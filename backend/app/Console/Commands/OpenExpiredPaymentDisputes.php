<?php

namespace App\Console\Commands;

use App\Modules\Moderation\Infrastructure\Models\Alert;
use App\Modules\Payment\Domain\Enums\PaymentState;
use App\Modules\Payment\Domain\Services\PaymentStateMachine;
use App\Modules\Payment\Infrastructure\Models\Dispute;
use App\Modules\Payment\Infrastructure\Models\Payment;
use App\Modules\Requests\Domain\Enums\MissionStatus;
use App\Modules\Requests\Domain\Services\MissionStateMachine;
use App\Shared\Support\Settings;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

/**
 * Ouvre automatiquement un litige « non reçu » pour chaque paiement
 * bloqué en `attente_confirmation` au-delà du délai
 * `payment.dispute_delay_hours` (72 h par défaut) : l'intervenant
 * n'a pas confirmé la réception dans les temps. Une alerte est
 * créée pour le back-office (kind `payment_dispute_auto`).
 *
 * Planifié horairement dans routes/console.php.
 */
class OpenExpiredPaymentDisputes extends Command
{
    protected $signature = 'payments:open-expired-disputes';

    protected $description = 'Ouvre un litige automatique sur les paiements non confirmés depuis payment.dispute_delay_hours';

    public function handle(): int
    {
        $delayHours = Settings::getInt('payment.dispute_delay_hours', 72);
        $cutoff = now()->subHours($delayHours);

        $opened = 0;

        Payment::where('state', PaymentState::AttenteConfirmation->value)
            ->with('mission')
            ->chunkById(100, function ($payments) use ($cutoff, $delayHours, &$opened) {
                foreach ($payments as $payment) {
                    // Entrée dans attente_confirmation (frise) ; repli sur updated_at.
                    $enteredAt = $payment->enteredStateAt('attente_confirmation')
                        ?? $payment->updated_at;

                    if ($enteredAt === null || $enteredAt->isAfter($cutoff)) {
                        continue;
                    }

                    DB::transaction(function () use ($payment, $delayHours, &$opened) {
                        $locked = Payment::whereKey($payment->id)->lockForUpdate()->firstOrFail();

                        // Double vérification : l'état a pu changer entre-temps.
                        if ($locked->state !== PaymentState::AttenteConfirmation) {
                            return;
                        }

                        PaymentStateMachine::transition(
                            $locked->state,
                            PaymentState::Litige,
                        );
                        $locked->forceFill(['state' => PaymentState::Litige])->save();
                        $locked->pushTimeline('litige');

                        $mission = $locked->mission;
                        if (MissionStateMachine::canReach($mission->status, MissionStatus::Litige)) {
                            $mission->forceFill(['status' => MissionStatus::Litige])->save();
                        }

                        // Litige ouvert « par le système » au nom du client
                        // (c'est lui qui attend la confirmation de réception).
                        Dispute::create([
                            'payment_id' => $locked->id,
                            'mission_id' => $mission->id,
                            'amount_xof' => $locked->amount_xof,
                            'reason' => "Non réception confirmée après {$delayHours} h — litige automatique.",
                            'opened_by' => $mission->client_id,
                            'state' => 'open',
                        ]);

                        // Alerte pour le responsable (back-office).
                        Alert::create([
                            'user_id' => $mission->provider_id,
                            'mission_id' => $mission->id,
                            'kind' => 'payment_dispute_auto',
                            'score' => 0,
                            'decision' => 'auto_opened',
                            'status' => 'open',
                        ]);

                        $opened++;
                    });
                }
            });

        $this->info("{$opened} litige(s) automatique(s) ouvert(s).");

        return self::SUCCESS;
    }
}
