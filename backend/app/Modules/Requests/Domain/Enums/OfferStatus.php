<?php

namespace App\Modules\Requests\Domain\Enums;

/**
 * Statut d'une offre (components.schemas.Offer.status).
 */
enum OfferStatus: string
{
    case Proposed = 'proposed';
    case Chosen = 'chosen';
    case Rejected = 'rejected';
    case Withdrawn = 'withdrawn';
}
