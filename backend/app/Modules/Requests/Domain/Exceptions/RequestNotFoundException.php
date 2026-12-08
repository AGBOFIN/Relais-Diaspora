<?php

namespace App\Modules\Requests\Domain\Exceptions;

use Symfony\Component\HttpKernel\Exception\HttpException;

/** Demande introuvable → 404 (message du mock frontend). */
class RequestNotFoundException extends HttpException
{
    public function __construct()
    {
        parent::__construct(404, 'Demande introuvable.');
    }
}
