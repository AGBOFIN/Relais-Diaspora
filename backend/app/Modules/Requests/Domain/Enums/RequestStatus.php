<?php

namespace App\Modules\Requests\Domain\Enums;

/**
 * Statut d'une demande (components.schemas.RequestStatus du contrat).
 *
 * `published` = ouverte aux offres ; `attributed` = une offre a été
 * choisie (mission créée) ; les statuts suivants suivent la mission ;
 * `disputed` = litige ouvert.
 */
enum RequestStatus: string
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

    /** Une demande « ouverte » accepte encore des offres. */
    public function acceptsOffers(): bool
    {
        return $this === self::Published;
    }
}
