<?php

namespace App\Modules\Requests\Domain\Exceptions;

use Symfony\Component\HttpKernel\Exception\HttpException;

/** Offre introuvable (ou rattachée à une autre demande) → 404. */
class OfferNotFoundException extends HttpException
{
    public function __construct()
    {
        parent::__construct(404, 'Offre introuvable.');
    }
}
