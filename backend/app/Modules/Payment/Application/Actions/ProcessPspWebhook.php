<?php

namespace App\Modules\Payment\Application\Actions;

use App\Modules\Payment\Domain\Enums\PaymentState;
use App\Modules\Payment\Domain\Services\PaymentStateMachine;
use App\Modules\Payment\Infrastructure\Models\LedgerEntry;
use App\Modules\Payment\Infrastructure\Models\Payment;
use App\Modules\Payment\Infrastructure\Models\WebhookEvent;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Traite un webhook PSP déjà authentifié (signature HMAC + horodatage
 * vérifiés par le contrôleur).
 *
 * Idempotence : `event_id` est UNIQUE en base — un rejeu renvoie
 * « duplicate » sans aucun effet. Seul un paiement en `attente_fonds`
 * est concerné : `succeeded` → sequestre (+ ledger), `failed` → echec.
 */
class ProcessPspWebhook
{
    /**
     * @param  array{id?: string, payment_id?: string, status?: string}  $event
     * @return 'processed'|'duplicate'|'ignored'
     *
     * @throws ValidationException payload invalide (400)
     */
    public function execute(array $event, ?string $signature): string
    {
        $eventId = $event['id'] ?? null;
        $paymentId = $event['payment_id'] ?? null;
        $status = $event['status'] ?? null;

        if (! is_string($eventId) || $eventId === ''
            || ! is_string($paymentId) || $paymentId === ''
            || ! in_array($status, ['succeeded', 'failed'], true)) {
            throw ValidationException::withMessages([
                'event' => ['Payload de webhook invalide.'],
            ]);
        }

        // Rejeu : l'event_id a déjà été enregistré → 200 sans effet.
        if (WebhookEvent::where('event_id', $eventId)->exists()) {
            return 'duplicate';
        }

        try {
            return DB::transaction(function () use ($event, $eventId, $paymentId, $status, $signature) {
                // La ligne webhook_events est insérée DANS la transaction :
                // une violation d'unicité (course entre deux requêtes)
                // fait échouer la transaction → rejoué proprement.
                $record = WebhookEvent::create([
                    'event_id' => $eventId,
                    'signature' => $signature,
                    'payload' => $event,
                    'received_at' => now(),
                ]);

                $payment = Payment::find($paymentId);
                if ($payment === null) {
                    // Événement pour un paiement inconnu : on l'archive
                    // (traçabilité) mais on ne touche à rien.
                    $record->forceFill(['processed_at' => now()])->save();

                    return 'ignored';
                }

                $locked = Payment::whereKey($payment->id)->lockForUpdate()->firstOrFail();

                // Seul attente_fonds est concerné par le webhook PSP.
                if ($locked->state !== PaymentState::AttenteFonds) {
                    $record->forceFill(['processed_at' => now()])->save();

                    return 'ignored';
                }

                $target = $status === 'succeeded'
                    ? PaymentState::Sequestre
                    : PaymentState::Echec;

                PaymentStateMachine::transition($locked->state, $target);
                $locked->forceFill(['state' => $target])->save();
                $locked->pushTimeline($target->value);

                if ($target === PaymentState::Sequestre) {
                    // Mouvement d'argent : les fonds entrent en séquestre.
                    LedgerEntry::record($locked, 'sequestre');
                }

                $record->forceFill(['processed_at' => now()])->save();

                return 'processed';
            });
        } catch (QueryException $e) {
            // Doublon d'event_id arrivé en course (deux webhooks
            // simultanés) : traité comme un rejeu, sans effet.
            if (str_contains($e->getMessage(), 'webhook_events_event_id_unique')
                || str_contains($e->getMessage(), 'duplicate key')) {
                return 'duplicate';
            }
            throw $e;
        }
    }
}
