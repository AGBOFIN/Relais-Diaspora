<?php

namespace App\Modules\Requests\Application\Actions;

use App\Modules\Identity\Infrastructure\Models\User;
use App\Modules\Requests\Domain\Enums\RequestStatus;
use App\Modules\Requests\Domain\Enums\RequestType;
use App\Modules\Requests\Infrastructure\Models\Request;
use Illuminate\Database\Eloquent\Collection;

/**
 * Liste des demandes visibles par un utilisateur, selon le contrat :
 * - `mine=true` ou rôle client → ses propres demandes ;
 * - provider → uniquement les demandes `published` (ouvertes) ;
 * - manager/admin → tout (modération).
 */
class ListRequests
{
    /**
     * @return Collection<int, Request>
     */
    public function execute(
        User $user,
        ?RequestType $type = null,
        ?RequestStatus $status = null,
        bool $mine = false,
    ): Collection {
        $query = Request::query()->with('items')->latest();

        if ($type !== null) {
            $query->where('type', $type);
        }
        if ($status !== null) {
            $query->where('status', $status);
        }

        // Périmètre de visibilité (rôle ET objet, comme les policies).
        if ($mine || $user->role->value === 'client') {
            $query->where('client_id', $user->id);
        } elseif ($user->role->value === 'provider') {
            $query->where('status', RequestStatus::Published);
        }
        // manager/admin : aucune restriction.

        return $query->get();
    }
}
