<?php

namespace App\Modules\Payment\Application\Actions;

use App\Modules\Identity\Infrastructure\Models\User;
use App\Modules\Payment\Domain\Enums\PaymentState;
use App\Modules\Payment\Domain\Services\PaymentStateMachine;
use App\Modules\Payment\Infrastructure\Models\LedgerEntry;
use App\Modules\Payment\Infrastructure\Models\Payment;
use App\Modules\Requests\Domain\Enums\MissionStatus;
use App\Modules\Requests\Domain\Services\MissionStateMachine;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpKernel\Exception\HttpException;

/**
 * Double confirmation par DEUX OTP distincts (cahier des charges) :
 * - le CLIENT valide la remise avec `remise_otp` : sequestre → verse →
 *   attente_confirmation (les fonds sont libérés, en attente que
 *   l'intervenant confirme avoir reçu) ;
 * - l'INTERVENANT confirme la réception avec `reception_otp` :
 *   attente_confirmation → cloture, et la mission passe « confirmee ».
 * Chaque étape écrit une entrée dans le grand livre (append-only).
 */
class ConfirmPayment
{
    public function execute(User $user, Payment $payment, string $otp): Payment
    {
        return DB::transaction(function () use ($user, $payment, $otp) {
            $locked = Payment::whereKey($payment->id)->lockForUpdate()->firstOrFail();
            $mission = $locked->mission;

            $isClient = $mission->client_id === $user->id;
            $isProvider = $mission->provider_id === $user->id;

            if ($isClient && $locked->state === PaymentState::Sequestre) {
                $this->assertOtp($locked->remise_otp, $otp);
                $this->apply($locked, PaymentState::Verse);
                $locked->pushTimeline('verse');
                // verse → attente_confirmation : libération effective,
                // il ne reste que la confirmation de réception.
                $this->apply($locked, PaymentState::AttenteConfirmation);
                $locked->pushTimeline('attente_confirmation');
                $locked->forceFill(['remise_confirmed_at' => now()])->save();
                // Mouvement d'argent : les fonds quittent le séquestre.
                LedgerEntry::record($locked, 'versement');
            } elseif ($isProvider && $locked->state === PaymentState::AttenteConfirmation) {
                $this->assertOtp($locked->reception_otp ?? '', $otp);
                $this->apply($locked, PaymentState::Cloture);
                $locked->pushTimeline('cloture');
                $locked->forceFill(['reception_confirmed_at' => now()])->save();
                LedgerEntry::record($locked, 'cloture');

                if (MissionStateMachine::canReach($mission->status, MissionStatus::Confirmee)) {
                    $mission->forceFill(['status' => MissionStatus::Confirmee])->save();
                }
            } else {
                throw new HttpException(
                    422,
                    "Transition impossible depuis l'état « {$locked->state->value} ».",
                );
            }

            return $locked->fresh();
        });
    }

    /** Change l'état via la machine à états (lève 422 si impossible). */
    private function apply(Payment $payment, PaymentState $to): void
    {
        PaymentStateMachine::transition($payment->state, $to);
        $payment->forceFill(['state' => $to])->save();
    }

    /** @throws HttpException 422 code OTP invalide */
    private function assertOtp(?string $expected, string $given): void
    {
        if ($expected === null || ! hash_equals($expected, $given)) {
            throw new HttpException(422, 'Code OTP invalide.');
        }
    }
}
