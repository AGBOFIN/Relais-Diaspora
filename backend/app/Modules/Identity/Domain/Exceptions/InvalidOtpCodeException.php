<?php

namespace App\Modules\Identity\Domain\Exceptions;

use Symfony\Component\HttpKernel\Exception\HttpException;

/**
 * Code OTP erroné → 401 avec le nombre de tentatives restantes (contrat Error).
 */
class InvalidOtpCodeException extends HttpException
{
    public function __construct(public readonly int $attemptsLeft)
    {
        parent::__construct(401, 'Code incorrect.');
    }

    /**
     * Charge utile JSON exacte attendue par le frontend.
     *
     * @return array<string, mixed>
     */
    public function payload(): array
    {
        return [
            'message' => $this->getMessage(),
            'attempts_left' => $this->attemptsLeft,
        ];
    }
}
