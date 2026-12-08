<?php

namespace App\Modules\Requests\Domain\Enums;

/**
 * Étape de la frise d'une mission (components.schemas.MissionStep.kind).
 * Les valeurs sont partagées avec RequestStatus pour les états d'avancement.
 */
enum MissionStepKind: string
{
    case Published = 'published';
    case Attributed = 'attributed';
    case InProgress = 'in_progress';
    case ProofDeposited = 'proof_deposited';
    case OnTheWay = 'on_the_way';
    case Delivered = 'delivered';
    case Confirmed = 'confirmed';
    case Cancelled = 'cancelled';
    case Disputed = 'disputed';
}
