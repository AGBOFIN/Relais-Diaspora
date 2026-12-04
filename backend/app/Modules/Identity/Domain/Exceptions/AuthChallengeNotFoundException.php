<?php

namespace App\Modules\Identity\Domain\Exceptions;

use Symfony\Component\HttpKernel\Exception\HttpException;

/**
 * Défi OTP inconnu lors d'un renvoi → 404 (mock frontend).
 */
class AuthChallengeNotFoundException extends HttpException
{
    public function __construct()
    {
        parent::__construct(404, 'Défi introuvable.');
    }
}
