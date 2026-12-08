<?php

namespace App\Modules\Requests\Domain\Exceptions;

use Symfony\Component\HttpKernel\Exception\HttpException;

/**
 * La demande est déjà attribuée (mission existante) ou n'accepte plus
 * d'offres → 409 (contrat : « Offre déjà pourvue ou demande clôturée »).
 */
class RequestAlreadyAttributedException extends HttpException
{
    public function __construct()
    {
        parent::__construct(409, 'Cette demande a déjà été attribuée.');
    }
}
