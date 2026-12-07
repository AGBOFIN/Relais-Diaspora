<?php

use App\Modules\Payment\Infrastructure\Models\LedgerEntry;
use App\Modules\Payment\Infrastructure\Models\Payment;
use App\Modules\Payment\Infrastructure\Models\WebhookEvent;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Tests\TestCase;

/*
|--------------------------------------------------------------------------
| Webhook PSP : signature HMAC, horodatage, idempotence, transitions
|--------------------------------------------------------------------------
*/

beforeEach(function () {
    Http::fake(['*' => Http::response(null, 202)]);
    config(['services.psp.webhook_secret' => 'test-psp-secret']);
});

/** Paiement frais en attente_fonds (POST /payments réel, PSP mocké). */
function awaitingPayment(TestCase $test): array
{
    [$client, $clientToken, , , $mission] = demoMission($test);

    $paymentId = withToken($test, $clientToken)
        ->withHeader('Idempotency-Key', 'wh-'.Str::random(10))
        ->postJson('/api/v1/payments', ['mission_id' => $mission->id])
        ->assertCreated()
        ->assertJsonPath('state', 'attente_fonds')
        ->json('id');

    return [$clientToken, $paymentId];
}

function pspEvent(string $paymentId, string $status = 'succeeded', ?string $id = null): array
{
    return [
        'id' => $id ?? 'evt-'.Str::random(12),
        'payment_id' => $paymentId,
        'status' => $status,
        'occurred_at' => now()->toISOString(),
    ];
}

test('signature invalide → 401, aucun effet', function () {
    [, $paymentId] = awaitingPayment($this);

    pspWebhook($this, pspEvent($paymentId), signature: 'mauvaise-signature')
        ->assertUnauthorized();

    expect(Payment::findOrFail($paymentId)->state->value)->toBe('attente_fonds')
        ->and(WebhookEvent::count())->toBe(0);
});

test('horodatage périmé (> 5 min) → 401', function () {
    [, $paymentId] = awaitingPayment($this);

    // Timestamp d'il y a 10 minutes.
    pspWebhook(
        $this,
        pspEvent($paymentId),
        timestamp: now()->subMinutes(10)->getTimestampMs(),
    )->assertUnauthorized();

    expect(Payment::findOrFail($paymentId)->state->value)->toBe('attente_fonds');
});

test('headers manquants → 401', function () {
    [, $paymentId] = awaitingPayment($this);

    $this->postJson('/api/v1/webhooks/psp', pspEvent($paymentId))
        ->assertUnauthorized();
});

test('webhook succeeded : attente_fonds → sequestre + ledger', function () {
    [, $paymentId] = awaitingPayment($this);

    pspWebhook($this, pspEvent($paymentId, 'succeeded'))
        ->assertOk()
        ->assertJsonPath('status', 'processed');

    $payment = Payment::findOrFail($paymentId);
    expect($payment->state->value)->toBe('sequestre')
        ->and($payment->timeline)->toHaveCount(3) // initie, attente_fonds, sequestre
        ->and(LedgerEntry::where('payment_id', $paymentId)->where('kind', 'sequestre')->exists())->toBeTrue()
        ->and(WebhookEvent::where('payload->payment_id', $paymentId)->exists())->toBeTrue();
});

test('webhook failed : attente_fonds → echec, pas de ledger', function () {
    [, $paymentId] = awaitingPayment($this);

    pspWebhook($this, pspEvent($paymentId, 'failed'))
        ->assertOk()
        ->assertJsonPath('status', 'processed');

    expect(Payment::findOrFail($paymentId)->state->value)->toBe('echec')
        ->and(LedgerEntry::where('payment_id', $paymentId)->count())->toBe(0);
});

test('rejeu du même event_id : 200 duplicate, aucun second effet', function () {
    [, $paymentId] = awaitingPayment($this);
    $event = pspEvent($paymentId, 'succeeded', id: 'evt-replay-001');

    pspWebhook($this, $event)->assertOk()->assertJsonPath('status', 'processed');
    pspWebhook($this, $event)->assertOk()->assertJsonPath('status', 'duplicate');

    // Un seul webhook enregistré, une seule écriture ledger.
    expect(WebhookEvent::where('event_id', 'evt-replay-001')->count())->toBe(1)
        ->and(LedgerEntry::where('payment_id', $paymentId)->count())->toBe(1)
        ->and(Payment::findOrFail($paymentId)->state->value)->toBe('sequestre');
});

test('webhook sur paiement déjà séquestré : ignoré sans effet', function () {
    [, $paymentId] = awaitingPayment($this);

    pspWebhook($this, pspEvent($paymentId, 'succeeded'))->assertOk();
    // Second événement (autre event_id) tardif → ignoré.
    pspWebhook($this, pspEvent($paymentId, 'failed'))->assertOk()->assertJsonPath('status', 'ignored');

    expect(Payment::findOrFail($paymentId)->state->value)->toBe('sequestre')
        ->and(LedgerEntry::where('payment_id', $paymentId)->count())->toBe(1);
});

test('payload invalide → 422', function () {
    pspWebhook($this, ['foo' => 'bar'])->assertUnprocessable();
});
