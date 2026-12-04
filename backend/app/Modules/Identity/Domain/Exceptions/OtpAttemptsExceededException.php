<?php

namespace App\Modules\Identity\Domain\Exceptions;

use Symfony\Component\HttpKernel\Exception\HttpException;

/**
 * Trop de codes erronés sur un défi → 422 (contrat : « Limite de tentatives »).
 */
class OtpAttemptsExceededException extends HttpException
{
    public function __construct()
    {
        parent::__construct(422, 'Trop de tentatives. Connectez-vous à nouveau.');
    }
}
