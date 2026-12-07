<?php

namespace App\Modules\Payment\Domain\Policies;

use App\Modules\Identity\Domain\Enums\UserRole;
use App\Modules\Identity\Infrastructure\Models\User;
use App\Modules\Payment\Infrastructure\Models\Payment;

/**
 * Droits sur un paiement : les deux participants de la mission
 * (client et intervenant), plus manager/admin pour la modération.
 */
class PaymentPolicy
{
    public function view(User $user, Payment $payment): bool
    {
        if (in_array($user->role, [UserRole::Manager, UserRole::Admin], true)) {
            return true;
        }

        return $payment->mission->client_id === $user->id
            || $payment->mission->provider_id === $user->id;
    }

    /** Confirmer par OTP : client (versement) ou intervenant (réception). */
    public function confirm(User $user, Payment $payment): bool
    {
        return $payment->mission->client_id === $user->id
            || $payment->mission->provider_id === $user->id;
    }

    /** Ouvrir un litige : réservé aux participants de la mission. */
    public function dispute(User $user, Payment $payment): bool
    {
        return $this->confirm($user, $payment);
    }
}
