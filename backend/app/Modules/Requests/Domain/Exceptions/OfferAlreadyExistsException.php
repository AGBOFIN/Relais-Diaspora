<?php

namespace App\Modules\Requests\Domain\Exceptions;

use Symfony\Component\HttpKernel\Exception\HttpException;

/**
 * L'intervenant a déjà proposé une offre sur cette demande → 409
 * (contrat : « Offre déjà existante pour ce couple »).
 */
class OfferAlreadyExistsException extends HttpException
{
    public function __construct()
    {
        parent::__construct(409, 'Vous avez déjà proposé une offre.');
    }
}
