<?php

namespace App\Modules\Payment\Domain\Services;

use App\Modules\Payment\Domain\Enums\PaymentState;
use App\Modules\Payment\Domain\Exceptions\InvalidPaymentTransitionException;

/**
 * Machine à états des paiements (séquestre simulé) : le client approvisionne
 * le séquestre, confirme le versement par OTP, l'intervenant confirme la
 * réception par OTP, puis le paiement est clôturé — ou soldé par un
 * litige tranché par le responsable (pay → cloture, refund → rembourse).
 */
final class PaymentStateMachine
{
    /**
     * Transitions autorisées — alignées sur le diagramme du cahier des
     * charges (02-modélisation) : toute transition absente est refusée.
     *
     * initie → attente_fonds (appel PSP) ; attente_fonds → sequestre
     * (webhook signé) ou echec ; sequestre → verse (OTP client) ;
     * verse → attente_confirmation ; attente_confirmation → cloture
     * (OTP intervenant) ; litige → cloture (décision pay) ou rembourse
     * (décision refund).
     *
     * @var array<string, list<PaymentState>>
     */
    private const TRANSITIONS = [
        'initie' => [PaymentState::AttenteFonds],
        'attente_fonds' => [PaymentState::Sequestre, PaymentState::Echec],
        // Le client valide la remise (OTP) ou conteste avant versement.
        'sequestre' => [PaymentState::Verse, PaymentState::Litige],
        'verse' => [PaymentState::AttenteConfirmation],
        'attente_confirmation' => [PaymentState::Cloture, PaymentState::Litige],
        // Litige tranché : versement au prestataire ou remboursement client.
        'litige' => [PaymentState::Cloture, PaymentState::Rembourse],
        // États terminaux : aucune sortie.
        'cloture' => [],
        'echec' => [],
        'rembourse' => [],
    ];

    public static function canTransition(PaymentState $from, PaymentState $to): bool
    {
        return in_array($to, self::TRANSITIONS[$from->value] ?? [], true);
    }

    /**
     * @throws InvalidPaymentTransitionException transition non prévue
     */
    public static function transition(PaymentState $from, PaymentState $to): PaymentState
    {
        if (! self::canTransition($from, $to)) {
            throw new InvalidPaymentTransitionException($from->value, $to->value);
        }

        return $to;
    }
}
