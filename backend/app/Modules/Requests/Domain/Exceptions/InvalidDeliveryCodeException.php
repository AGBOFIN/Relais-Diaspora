<?php

namespace App\Modules\Requests\Domain\Exceptions;

use Symfony\Component\HttpKernel\Exception\HttpException;

/**
 * Code de remise invalide, expiré ou déjà utilisé → 422 avec
 * `attempts_left` dans le corps (format du mock frontend).
 */
class InvalidDeliveryCodeException extends HttpException
{
    public function __construct(public readonly int $attemptsLeft)
    {
        parent::__construct(422, 'Code invalide.');
    }
}
