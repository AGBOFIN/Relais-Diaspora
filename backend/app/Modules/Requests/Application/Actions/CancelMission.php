<?php

namespace App\Modules\Requests\Application\Actions;

use App\Events\MissionUpdated;
use App\Modules\Identity\Application\Actions\NotifyUser;
use App\Modules\Payment\Domain\Enums\PaymentState;
use App\Modules\Payment\Domain\Services\PaymentStateMachine;
use App\Modules\Payment\Infrastructure\Models\Payment;
use App\Modules\Requests\Domain\Enums\MissionStatus;
use App\Modules\Requests\Domain\Services\MissionStateMachine;
use App\Modules\Requests\Infrastructure\Models\Mission;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpKernel\Exception\HttpException;

/**
 * Annulation de mission par le CLIENT, avant la mise en route
 * (statuts `attribuee` / `en_cours` uniquement — au-delà, l'intervenant
 * a déjà travaillé : le litige reste la voie).
 *
 * Effet de bord : un paiement encore `sequestre` est remboursé
 * (sequestre → litige → rembourse, transitions légales de la machine) ;
 * un paiement `initie`/`attente_fonds` est soldé `echec` (fonds jamais
 * séquestrés). `verse`/`attente_confirmation` bloquent l'annulation
 * (422) : le litige existe pour ça.
 */
class CancelMission
{
    /** Statuts où le client peut encore annuler sans préjudice. */
    private const CANCELLABLE = [
        MissionStatus::Attribuee,
        MissionStatus::EnCours,
    ];

    public function __construct(private readonly NotifyUser $notify) {}

    public function execute(Mission $mission): Mission
    {
        if (! in_array($mission->status, self::CANCELLABLE, true)) {
            throw new HttpException(
                409,
                'Annulation impossible à ce stade — ouvrez un litige si nécessaire.',
            );
        }

        if (! MissionStateMachine::canTransition($mission->status, MissionStatus::Annulee)) {
            throw new HttpException(409, 'Transition interdite par la machine à états.');
        }

        return DB::transaction(function () use ($mission) {
            $payment = $mission->payment;

            if ($payment !== null) {
                $this->settlePayment($payment);
            }

            $mission->forceFill(['status' => MissionStatus::Annulee])->save();

            MissionUpdated::dispatch($mission->fresh());

            // Contrepartie informée (intervenant).
            $provider = $mission->provider;
            if ($provider !== null) {
                $this->notify->execute(
                    $provider,
                    'mission',
                    'Mission annulée',
                    "« {$mission->request?->title} » a été annulée par le client.",
                    "/missions/{$mission->id}",
                );
            }

            return $mission->fresh();
        });
    }

    /** Solde le paiement attaché selon son état courant. */
    private function settlePayment(Payment $payment): void
    {
        $locked = Payment::whereKey($payment->id)->lockForUpdate()->firstOrFail();

        if ($locked->state === PaymentState::Sequestre) {
            // Fonds séquestrés non versés → remboursement client.
            PaymentStateMachine::transition($locked->state, PaymentState::Litige);
            $locked->forceFill(['state' => PaymentState::Litige])->save();
            $locked->pushTimeline('litige');

            PaymentStateMachine::transition($locked->state, PaymentState::Rembourse);
            $locked->forceFill(['state' => PaymentState::Rembourse])->save();
            $locked->pushTimeline('remboursement');
        } elseif (in_array($locked->state, [PaymentState::Verse, PaymentState::AttenteConfirmation], true)) {
            throw new HttpException(
                409,
                'Le paiement est déjà en cours de versement — utilisez le litige.',
            );
        } elseif (in_array($locked->state, [PaymentState::Initie, PaymentState::AttenteFonds], true)) {
            PaymentStateMachine::transition($locked->state, PaymentState::Echec);
            $locked->forceFill(['state' => PaymentState::Echec])->save();
            $locked->pushTimeline('echec_annulation');
        }
    }
}
