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
}
