<?php

namespace App\Modules\Payment\Domain\Enums;

/**
 * États d'un paiement simulé (séquestre) — components.schemas.PaymentState
 * du contrat. La machine à états n'autorise que les transitions listées
 * dans PaymentStateMachine.
 */
enum PaymentState: string
{
    case Initie = 'initie';
    case AttenteFonds = 'attente_fonds';
    case Sequestre = 'sequestre';
    case Verse = 'verse';
    case AttenteConfirmation = 'attente_confirmation';
    case Cloture = 'cloture';
    case Litige = 'litige';
    case Echec = 'echec';
    case Rembourse = 'rembourse';
}
