<?php

namespace App\Modules\Requests\Application\Actions;

use App\Modules\Identity\Infrastructure\Models\User;
use App\Modules\Requests\Infrastructure\Models\Mission;
use Illuminate\Database\Eloquent\Collection;

/**
 * « Mes missions » : un client voit ses missions côté client, un
 * intervenant côté prestataire ; manager/admin voient tout.
 * Le filtre `role` du contrat permet de préciser la casquette.
 */
class ListMissions
{
    /**
     * @return Collection<int, Mission>
     */
    public function execute(
        User $user,
        ?string $status = null,
        ?string $role = null,
    ): Collection {
        $query = Mission::query()
            ->with(['request.items', 'client', 'provider', 'steps'])
            ->latest();

        if ($status !== null && $status !== '') {
            $query->where('status', $status);
        }

        // Périmètre : manager/admin → tout ; sinon la casquette demandée
        // (client|provider) ou le rôle réel de l'utilisateur.
        $asProvider = $role === 'provider'
            || ($role === null && $user->role->value === 'provider');

        if (! $user->role->canAccessBackoffice()) {
            $asProvider
                ? $query->where('provider_id', $user->id)
                : $query->where('client_id', $user->id);
        }

        return $query->get();
    }
}
