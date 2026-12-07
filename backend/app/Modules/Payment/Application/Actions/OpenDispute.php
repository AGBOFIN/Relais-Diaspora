<?php

namespace App\Modules\Payment\Application\Actions;

use App\Modules\Identity\Infrastructure\Models\User;
use App\Modules\Payment\Domain\Enums\PaymentState;
use App\Modules\Payment\Domain\Services\PaymentStateMachine;
use App\Modules\Payment\Infrastructure\Models\Dispute;
use App\Modules\Payment\Infrastructure\Models\Payment;
use App\Modules\Requests\Domain\Enums\MissionStatus;
use App\Modules\Requests\Domain\Services\MissionStateMachine;
use App\Shared\Support\Settings;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpKernel\Exception\HttpException;

/**
 * Ouvre un litige sur un paiement : le paiement passe « litige » et la
 * mission suit (statut « litige »). Réservé aux participants.
 *
 * Règle du cahier des charges : litige possible depuis `sequestre`,
 * ou depuis `attente_confirmation` UNIQUEMENT quand le délai
 * `payment.dispute_delay_hours` (72 h par défaut, paramétrable) est
 * dépassé — « non reçu » côté intervenant.
 */
class OpenDispute
{
    /** États depuis lesquels un litige peut être ouvert à tout moment. */
    private const DISPUTABLE_ANYTIME = [PaymentState::Sequestre];

    public function execute(User $user, Payment $payment, string $reason): Dispute
    {
        $mission = $payment->mission;

        if ($mission->client_id !== $user->id && $mission->provider_id !== $user->id) {
            throw new HttpException(403, 'Litige réservé aux participants de la mission.');
        }

        if (! $this->isDisputable($payment)) {
            throw new HttpException(409, 'Litige non ouvert dans cet état.');
        }

        return DB::transaction(function () use ($user, $payment, $mission, $reason) {
            $locked = Payment::whereKey($payment->id)->lockForUpdate()->firstOrFail();

            PaymentStateMachine::transition($locked->state, PaymentState::Litige);
            $locked->forceFill(['state' => PaymentState::Litige])->save();
            $locked->pushTimeline('litige');

            if (MissionStateMachine::canReach($mission->status, MissionStatus::Litige)) {
                $mission->forceFill(['status' => MissionStatus::Litige])->save();
            }

            return Dispute::create([
                'payment_id' => $locked->id,
                'mission_id' => $mission->id,
                'amount_xof' => $locked->amount_xof,
                'reason' => $reason,
                'opened_by' => $user->id,
                'state' => 'open',
            ]);
        });
    }

    /**
     * Le paiement est-il contestable ? `sequestre` toujours ;
     * `attente_confirmation` seulement après le délai paramétré.
     */
    public function isDisputable(Payment $payment): bool
    {
        if (in_array($payment->state, self::DISPUTABLE_ANYTIME, true)) {
            return true;
        }

        if ($payment->state !== PaymentState::AttenteConfirmation) {
            return false;
        }

        $enteredAt = $payment->enteredStateAt('attente_confirmation') ?? $payment->updated_at;
        $delayHours = Settings::getInt('payment.dispute_delay_hours', 72);

        return $enteredAt !== null
            && $enteredAt->addHours($delayHours)->isPast();
    }
}
