<?php

namespace App\Modules\Payment\Domain\Exceptions;

use Symfony\Component\HttpKernel\Exception\HttpException;

/**
 * Transition d'état de paiement non prévue par la machine à états
 * → 422 (le contrat : « OTP invalide ou transition interdite »).
 */
class InvalidPaymentTransitionException extends HttpException
{
    public function __construct(string $from, string $to)
    {
        parent::__construct(
            422,
            "Transition de paiement impossible : « {$from} » → « {$to} ».",
        );
    }
}
