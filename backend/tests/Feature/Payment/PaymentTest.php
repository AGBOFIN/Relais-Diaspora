<?php

use App\Modules\Moderation\Infrastructure\Models\Alert;
use App\Modules\Payment\Infrastructure\Models\Dispute;
use App\Modules\Payment\Infrastructure\Models\LedgerEntry;
use App\Modules\Payment\Infrastructure\Models\Payment;
use App\Modules\Requests\Infrastructure\Models\Request;
use Illuminate\Database\QueryException;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

/*
|--------------------------------------------------------------------------
| Paiement simulé (séquestre) : PSP, webhook, OTP doubles, litige, reçu
|--------------------------------------------------------------------------
| Le PSP est mocké par Http::fake ; le passage en « sequestre » passe
| par le VRAI endpoint webhook (pspWebhook/escrowPayment).
| OTP de démo = 000000 pour les deux codes (APP_ENV=testing).
*/

beforeEach(function () {
    // Le simulateur PSP répond 202 ; le webhook est simulé à la main.
    Http::fake(['*' => Http::response(null, 202)]);
    config(['services.psp.webhook_secret' => 'test-psp-secret']);
});

test('POST /payments : Idempotency-Key obligatoire, cycle initie → attente_fonds → sequestre', function () {
    [$client, $clientToken, $provider, $providerToken, $mission] = demoMission($this);

    // Sans en-tête → 422.
    withToken($this, $clientToken)
        ->postJson('/api/v1/payments', ['mission_id' => $mission->id])
        ->assertUnprocessable();

    // Avec clé → 201, état attente_fonds (le webhook PSP n'est pas encore arrivé).
    $response = withToken($this, $clientToken)
        ->withHeader('Idempotency-Key', 'test-key-0001')
        ->postJson('/api/v1/payments', ['mission_id' => $mission->id])
        ->assertCreated()
        ->assertJsonPath('state', 'attente_fonds')
        ->assertJsonPath('amount_xof', 9000);

    // Les OTP ne sortent jamais, même en JSON brut.
    expect($response->getContent())->not->toContain('remise_otp')
        ->and($response->getContent())->not->toContain('reception_otp');
    expect($response->json('timeline'))->toHaveCount(2);

    // Le PSP a bien été appelé (charge).
    Http::assertSent(fn ($r) => str_contains($r->url(), '/charge')
        && $r['payment_id'] !== null
        && $r['amount_xof'] === 9000);

    // Webhook de succès → sequestre + entrée ledger.
    escrowPayment($this, $response->json('id'));

    $payment = Payment::findOrFail($response->json('id'));
    expect($payment->state->value)->toBe('sequestre')
        ->and($payment->ledgerEntries()->where('kind', 'sequestre')->exists())->toBeTrue();
});

test('POST /payments : rejeu idempotent et double paiement → 409', function () {
    [$client, $clientToken, $provider, $providerToken, $mission] = demoMission($this);

    $first = withToken($this, $clientToken)
        ->withHeader('Idempotency-Key', 'idem-abc-123')
        ->postJson('/api/v1/payments', ['mission_id' => $mission->id])
        ->assertCreated()
        ->json('id');

    // Même clé → même paiement (201, pas de doublon, pas de second appel PSP).
    $replay = withToken($this, $clientToken)
        ->withHeader('Idempotency-Key', 'idem-abc-123')
        ->postJson('/api/v1/payments', ['mission_id' => $mission->id])
        ->assertCreated()
        ->json('id');
    expect($replay)->toBe($first);

    // Clé différente sur mission déjà payée → 409 (contrat).
    withToken($this, $clientToken)
        ->withHeader('Idempotency-Key', 'idem-xyz-999')
        ->postJson('/api/v1/payments', ['mission_id' => $mission->id])
        ->assertStatus(409);

    // Un seul paiement en base.
    expect(Payment::count())->toBe(1);
});

test('POST /payments : PSP injoignable → paiement en echec + 502', function () {
    [$client, $clientToken, $provider, $providerToken, $mission] = demoMission($this);

    Http::fake(fn () => throw new ConnectionException('down'));

    withToken($this, $clientToken)
        ->withHeader('Idempotency-Key', 'psp-down-key-1')
        ->postJson('/api/v1/payments', ['mission_id' => $mission->id])
        ->assertStatus(502);

    expect(Payment::sole()->state->value)->toBe('echec');
});

test('POST /payments : droits et éligibilité', function () {
    [$client, $clientToken, $provider, $providerToken, $mission] = demoMission($this);

    // Le provider ne paie pas → 403.
    withToken($this, $providerToken)
        ->withHeader('Idempotency-Key', 'provider-key-1')
        ->postJson('/api/v1/payments', ['mission_id' => $mission->id])
        ->assertForbidden();

    // Mission introuvable → 404.
    withToken($this, $clientToken)
        ->withHeader('Idempotency-Key', 'missing-key-1')
        ->postJson('/api/v1/payments', ['mission_id' => (string) Str::uuid()])
        ->assertNotFound();

    // Mission clôturée → non payable (409).
    $mission->forceFill(['status' => 'confirmee'])->save();
    withToken($this, $clientToken)
        ->withHeader('Idempotency-Key', 'closed-key-01')
        ->postJson('/api/v1/payments', ['mission_id' => $mission->id])
        ->assertStatus(409);
});

test('GET /payments?mission_id : participants seulement', function () {
    [$client, $clientToken, $provider, $providerToken, $mission] = demoMission($this);
    [$other, $otherToken] = makeUser(['email' => 'pay@demo.test']);

    withToken($this, $clientToken)
        ->withHeader('Idempotency-Key', 'get-key-00001')
        ->postJson('/api/v1/payments', ['mission_id' => $mission->id])
        ->assertCreated();

    // Participant → 200.
    withToken($this, $providerToken)
        ->getJson("/api/v1/payments?mission_id={$mission->id}")
        ->assertOk()
        ->assertJsonPath('data.0.state', 'attente_fonds')
        ->assertJsonPath('data.0.mission_id', $mission->id);

    // Tiers → 403.
    withToken($this, $otherToken)
        ->getJson("/api/v1/payments?mission_id={$mission->id}")
        ->assertForbidden();

    // Mission sans paiement → 404.
    [$client2, $client2Token] = registerAndVerify($this, [
        'email' => 'c2@demo.test', 'pseudonym' => 'ClientDeux',
    ]);
    $empty = Request::create([
        'client_id' => $client2->id, 'type' => 'course', 'title' => 'Vide',
        'status' => 'published',
    ]);
    withToken($this, $client2Token)
        ->getJson("/api/v1/payments?mission_id={$empty->id}")
        ->assertNotFound();
});

test('double confirmation OTP distincte : client verse, intervenant réception → clôture', function () {
    [$client, $clientToken, $provider, $providerToken, $mission] = demoMission($this);

    $paymentId = escrowedPayment($this, $clientToken, $mission->id);

    // Les deux OTP de démo valent 000000 : on différencie en base pour
    // prouver que ce sont DEUX codes distincts.
    Payment::whereKey($paymentId)->update(['reception_otp' => '654321']);

    // Mauvais OTP client → 422.
    withToken($this, $clientToken)
        ->postJson("/api/v1/payments/{$paymentId}/confirm", ['otp' => '111111'])
        ->assertUnprocessable()
        ->assertJsonPath('message', 'Code OTP invalide.');

    // L'OTP de réception ne fonctionne PAS pour le client.
    withToken($this, $clientToken)
        ->postJson("/api/v1/payments/{$paymentId}/confirm", ['otp' => '654321'])
        ->assertUnprocessable()
        ->assertJsonPath('message', 'Code OTP invalide.');

    // Client confirme la remise (remise_otp) → verse → attente_confirmation.
    withToken($this, $clientToken)
        ->postJson("/api/v1/payments/{$paymentId}/confirm", ['otp' => '000000'])
        ->assertOk()
        ->assertJsonPath('state', 'attente_confirmation');

    // Le provider doit utiliser SON OTP (reception_otp), pas celui du client.
    withToken($this, $providerToken)
        ->postJson("/api/v1/payments/{$paymentId}/confirm", ['otp' => '000000'])
        ->assertUnprocessable()
        ->assertJsonPath('message', 'Code OTP invalide.');

    withToken($this, $providerToken)
        ->postJson("/api/v1/payments/{$paymentId}/confirm", ['otp' => '654321'])
        ->assertOk()
        ->assertJsonPath('state', 'cloture');

    $payment = Payment::findOrFail($paymentId);
    expect($payment->remise_confirmed_at)->not->toBeNull()
        ->and($payment->reception_confirmed_at)->not->toBeNull()
        ->and($mission->fresh()->status->value)->toBe('confirmee');

    // Ledger : sequestre + versement + cloture.
    expect($payment->ledgerEntries()->pluck('kind')->all())
        ->toBe(['sequestre', 'versement', 'cloture']);

    // Nouvelle confirmation → 422 transition impossible.
    withToken($this, $clientToken)
        ->postJson("/api/v1/payments/{$paymentId}/confirm", ['otp' => '000000'])
        ->assertUnprocessable();
});

test('clôture impossible sans les deux confirmations', function () {
    [$client, $clientToken, $provider, $providerToken, $mission] = demoMission($this);

    $paymentId = escrowedPayment($this, $clientToken, $mission->id);

    // Le provider ne peut pas confirmer avant la remise du client.
    withToken($this, $providerToken)
        ->postJson("/api/v1/payments/{$paymentId}/confirm", ['otp' => '000000'])
        ->assertUnprocessable();

    // Même avec le bon OTP provider, l'état bloque (attente sequestre).
    Payment::whereKey($paymentId)->update(['reception_otp' => '000000']);
    withToken($this, $providerToken)
        ->postJson("/api/v1/payments/{$paymentId}/confirm", ['otp' => '000000'])
        ->assertUnprocessable();

    expect(Payment::findOrFail($paymentId)->state->value)->toBe('sequestre')
        ->and($mission->fresh()->status->value)->not->toBe('confirmee');
});

test('litige : depuis sequestre oui, depuis attente_confirmation seulement après 72 h', function () {
    [$client, $clientToken, $provider, $providerToken, $mission] = demoMission($this);
    [$manager, $managerToken] = makeUser(['role' => 'manager', 'status' => 'active', 'email' => 'mgr@demo.test']);

    $paymentId = escrowedPayment($this, $clientToken, $mission->id);

    // Motif trop court → 422.
    withToken($this, $clientToken)
        ->postJson("/api/v1/payments/{$paymentId}/dispute", ['reason' => 'court'])
        ->assertUnprocessable();

    // Litige ouvert depuis sequestre → 201, paiement et mission « litige ».
    withToken($this, $clientToken)
        ->postJson("/api/v1/payments/{$paymentId}/dispute", [
            'reason' => "Le livreur n'est jamais arrivé.",
        ])
        ->assertCreated()
        ->assertJsonPath('message', 'Litige ouvert.');

    expect(Payment::findOrFail($paymentId)->state->value)->toBe('litige')
        ->and($mission->fresh()->status->value)->toBe('litige');

    // Le litige apparaît dans /manager/disputes (responsable).
    $disputes = withToken($this, $managerToken)
        ->getJson('/api/v1/manager/disputes')
        ->assertOk()
        ->json('data');
    $dispute = collect($disputes)->firstWhere('payment_id', $paymentId);
    expect($dispute)->not->toBeNull();

    // Un client ne peut pas trancher → 403.
    withToken($this, $clientToken)
        ->postJson("/api/v1/manager/disputes/{$dispute['id']}/resolve", [
            'decision' => 'refund', 'motive' => 'Preuve insuffisante fournie.',
        ])
        ->assertForbidden();

    // Le responsable rembourse → payment rembourse, mission annulee.
    withToken($this, $managerToken)
        ->postJson("/api/v1/manager/disputes/{$dispute['id']}/resolve", [
            'decision' => 'refund', 'motive' => 'Preuve insuffisante fournie.',
        ])
        ->assertOk()
        ->assertJsonPath('message', 'Litige tranché.');

    expect(Payment::findOrFail($paymentId)->state->value)->toBe('rembourse')
        ->and($mission->fresh()->status->value)->toBe('annulee')
        // Remboursement tracé dans le grand livre.
        ->and(LedgerEntry::where('payment_id', $paymentId)->where('kind', 'remboursement')->exists())->toBeTrue();
});

test('litige depuis attente_confirmation : refusé avant 72 h, accepté après', function () {
    [$client, $clientToken, $provider, $providerToken, $mission] = demoMission($this);

    $paymentId = escrowedPayment($this, $clientToken, $mission->id);

    // Client confirme la remise → attente_confirmation.
    withToken($this, $clientToken)
        ->postJson("/api/v1/payments/{$paymentId}/confirm", ['otp' => '000000'])
        ->assertOk()
        ->assertJsonPath('state', 'attente_confirmation');

    // Avant 72 h → 409.
    withToken($this, $clientToken)
        ->postJson("/api/v1/payments/{$paymentId}/dispute", [
            'reason' => 'Le client prétend ne rien avoir reçu.',
        ])
        ->assertStatus(409);

    // Après 72 h → 201.
    $this->travel(73)->hours();
    withToken($this, $clientToken)
        ->postJson("/api/v1/payments/{$paymentId}/dispute", [
            'reason' => 'Le client prétend ne rien avoir reçu.',
        ])
        ->assertCreated();
});

test('commande planifiée : litige automatique après le délai + alerte', function () {
    [$client, $clientToken, $provider, $providerToken, $mission] = demoMission($this);

    $paymentId = escrowedPayment($this, $clientToken, $mission->id);
    withToken($this, $clientToken)
        ->postJson("/api/v1/payments/{$paymentId}/confirm", ['otp' => '000000'])
        ->assertOk();

    // Pas encore expiré → rien.
    $this->artisan('payments:open-expired-disputes')->assertSuccessful();
    expect(Dispute::count())->toBe(0);

    // 73 h plus tard → litige auto + alerte pour le responsable.
    $this->travel(73)->hours();
    $this->artisan('payments:open-expired-disputes')->assertSuccessful();

    $payment = Payment::findOrFail($paymentId);
    expect($payment->state->value)->toBe('litige')
        ->and($payment->openDispute)->not->toBeNull()
        ->and($payment->openDispute->reason)->toContain('automatique')
        ->and($mission->fresh()->status->value)->toBe('litige')
        ->and(Alert::where('mission_id', $mission->id)
            ->where('kind', 'payment_dispute_auto')->exists())->toBeTrue();

    // Seconde exécution : idempotente (le paiement n'est plus en attente).
    $this->artisan('payments:open-expired-disputes')->assertSuccessful();
    expect(Dispute::count())->toBe(1);
});

test('ledger_entries : UPDATE et DELETE interdits par trigger PostgreSQL', function () {
    // Le trigger n'existe que sous PostgreSQL (sqlite = CI sans triggers).
    if (DB::getDriverName() !== 'pgsql') {
        $this->markTestSkipped('Trigger ledger_no_change propre à PostgreSQL.');
    }

    [$client, $clientToken, $provider, $providerToken, $mission] = demoMission($this);

    $paymentId = escrowedPayment($this, $clientToken, $mission->id);
    $entry = LedgerEntry::where('payment_id', $paymentId)->sole();

    // UPDATE → exception (trigger ledger_no_change). La sous-transaction
    // isole le rollback en savepoint pour ne pas avorter le test.
    expect(fn () => DB::transaction(fn () => DB::table('ledger_entries')
        ->where('id', $entry->id)
        ->update(['amount_xof' => 1])))->toThrow(QueryException::class);

    // DELETE → exception.
    expect(fn () => DB::transaction(fn () => DB::table('ledger_entries')
        ->where('id', $entry->id)
        ->delete()))->toThrow(QueryException::class);

    // L'entrée est toujours là, inchangée.
    expect(LedgerEntry::findOrFail($entry->id)->amount_xof)->toBe(9000);
});

test('reçu PDF : 409 avant clôture, PDF valide après', function () {
    [$client, $clientToken, $provider, $providerToken, $mission] = demoMission($this);

    $paymentId = escrowedPayment($this, $clientToken, $mission->id);

    // Séquestre → 409.
    withToken($this, $clientToken)
        ->get("/api/v1/payments/{$paymentId}/receipt")
        ->assertStatus(409);

    // Cycle complet → cloture.
    withToken($this, $clientToken)
        ->postJson("/api/v1/payments/{$paymentId}/confirm", ['otp' => '000000'])->assertOk();
    withToken($this, $providerToken)
        ->postJson("/api/v1/payments/{$paymentId}/confirm", ['otp' => '000000'])->assertOk();

    // Reçu → 200 application/pdf commençant par %PDF.
    $response = withToken($this, $clientToken)
        ->get("/api/v1/payments/{$paymentId}/receipt")
        ->assertOk()
        ->assertHeader('Content-Type', 'application/pdf');
    expect($response->getContent())->toStartWith('%PDF');
});

test('litige sur paiement clôturé → 409', function () {
    [$client, $clientToken, $provider, $providerToken, $mission] = demoMission($this);

    $paymentId = escrowedPayment($this, $clientToken, $mission->id);

    // Clôture directe en base (le flux complet est testé ailleurs).
    Payment::whereKey($paymentId)->update(['state' => 'cloture']);

    withToken($this, $clientToken)
        ->postJson("/api/v1/payments/{$paymentId}/dispute", [
            'reason' => 'Tentative de litige après clôture.',
        ])
        ->assertStatus(409);
});
