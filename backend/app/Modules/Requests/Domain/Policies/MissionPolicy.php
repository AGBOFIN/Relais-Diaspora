<?php

namespace App\Modules\Requests\Domain\Policies;

use App\Modules\Identity\Domain\Enums\UserRole;
use App\Modules\Identity\Infrastructure\Models\User;
use App\Modules\Requests\Infrastructure\Models\Mission;

/**
 * Droits sur une mission : le client et le prestataire de la mission,
 * plus manager/admin pour la modération.
 */
class MissionPolicy
{
    public function viewAny(User $user): bool
    {
        return true; // filtrage par rôle dans ListMissions
    }

    public function view(User $user, Mission $mission): bool
    {
        if ($user->role === UserRole::Manager || $user->role === UserRole::Admin) {
            return true;
        }

        return $mission->client_id === $user->id
            || $mission->provider_id === $user->id;
    }

    /** Le participant est-il le client de la mission ? */
    public function isClient(User $user, Mission $mission): bool
    {
        return $mission->client_id === $user->id;
    }

    /** Le participant est-il l'intervenant de la mission ? */
    public function isProvider(User $user, Mission $mission): bool
    {
        return $mission->provider_id === $user->id;
    }

    /** Déclarer une étape ou déposer une preuve : intervenant de la mission. */
    public function declareStep(User $user, Mission $mission): bool
    {
        return $this->isProvider($user, $mission);
    }

    /** Consulter le code de remise : client de la mission uniquement. */
    public function viewDeliveryCode(User $user, Mission $mission): bool
    {
        return $this->isClient($user, $mission);
    }

    /** Saisir le code de remise : intervenant de la mission. */
    public function verifyDeliveryCode(User $user, Mission $mission): bool
    {
        return $this->isProvider($user, $mission);
    }

    /** Appel audio : réservé aux deux participants (pas de manager). */
    public function call(User $user, Mission $mission): bool
    {
        return $this->isClient($user, $mission) || $this->isProvider($user, $mission);
    }

    /** Déposer un avis : client de la mission. */
    public function review(User $user, Mission $mission): bool
    {
        return $this->isClient($user, $mission);
    }

    /** Envoyer un message : les deux participants (ni manager ni admin). */
    public function message(User $user, Mission $mission): bool
    {
        return $this->isClient($user, $mission) || $this->isProvider($user, $mission);
    }

    /** Annuler la mission : client uniquement (l'intervenant passe par les étapes). */
    public function cancel(User $user, Mission $mission): bool
    {
        return $this->isClient($user, $mission);
    }

    /** Signaler une mission : les deux participants. */
    public function report(User $user, Mission $mission): bool
    {
        return $this->isClient($user, $mission) || $this->isProvider($user, $mission);
    }
}
