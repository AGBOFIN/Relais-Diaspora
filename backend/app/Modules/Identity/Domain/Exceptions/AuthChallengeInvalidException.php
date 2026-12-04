<?php

namespace App\Modules\Identity\Domain\Exceptions;

use Symfony\Component\HttpKernel\Exception\HttpException;

/**
 * Défi OTP introuvable, expiré ou déjà consommé → 401 (contrat).
 */
class AuthChallengeInvalidException extends HttpException
{
    public function __construct()
    {
        parent::__construct(401, 'Code expiré, demandez un nouveau code.');
    }
}
