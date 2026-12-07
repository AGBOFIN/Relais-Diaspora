<?php

namespace App\Modules\Payment\Application\Actions;

use App\Modules\Identity\Infrastructure\Models\User;
use App\Modules\Payment\Domain\Enums\PaymentState;
use App\Modules\Payment\Domain\Services\PaymentStateMachine;
use App\Modules\Payment\Infrastructure\Models\Dispute;
use App\Modules\Payment\Infrastructure\Models\LedgerEntry;
use App\Modules\Requests\Domain\Enums\MissionStatus;
use App\Modules\Requests\Domain\Services\MissionStateMachine;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpKernel\Exception\HttpException;

/**
 * Le responsable tranche un litige : `pay` → paiement clôturé et mission
 * confirmée ; `refund` → paiement remboursé et mission annulée.
 * Motif obligatoire (10-1000 caractères, validé par le FormRequest).
 */
class ResolveDispute
{
    public function execute(User $manager, Dispute $dispute, string $decision, string $motive): Dispute
    {
        if ($dispute->state !== 'open') {
            throw new HttpException(409, 'Litige déjà tranché.');
        }

        return DB::transaction(function () use ($manager, $dispute, $decision, $motive) {
            $payment = $dispute->payment()->lockForUpdate()->firstOrFail();
            $mission = $dispute->mission;

            // pay → cloture / confirmee ; refund → rembourse / annulee.
            $paymentTarget = $decision === 'pay'
                ? PaymentState::Cloture
                : PaymentState::Rembourse;
            $missionTarget = $decision === 'pay'
                ? MissionStatus::Confirmee
                : MissionStatus::Annulee;

            PaymentStateMachine::transition($payment->state, $paymentTarget);
            $payment->forceFill(['state' => $paymentTarget])->save();
            $payment->pushTimeline($paymentTarget->value);

            // Mouvement d'argent tranché : versement ou remboursement.
            LedgerEntry::record(
                $payment,
                $decision === 'pay' ? 'cloture' : 'remboursement',
            );

            if (MissionStateMachine::canReach($mission->status, $missionTarget)) {
                $mission->forceFill(['status' => $missionTarget])->save();
            }

            $dispute->forceFill([
                'state' => 'resolved',
                'decision' => $decision,
                'motive' => $motive,
                'resolved_by' => $manager->id,
                'resolved_at' => now(),
            ])->save();

            return $dispute->fresh();
        });
    }
}
