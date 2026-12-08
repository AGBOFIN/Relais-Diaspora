<?php

namespace App\Modules\Messaging\Application\Actions;

use App\Modules\Messaging\Infrastructure\Models\Message;
use App\Modules\Requests\Infrastructure\Models\Mission;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Collection;

/**
 * Historise les messages d'une mission, plus récents d'abord.
 * `before` = curseur de pagination : retourne les messages plus anciens
 * que celui dont l'id est fourni (50 max par page, comme une timeline).
 *
 * @return Collection<int, Message>|LengthAwarePaginator
 */
class ListMessages
{
    /**
     * @return Collection<int, Message>
     */
    public function execute(Mission $mission, ?string $beforeId = null)
    {
        $query = Message::where('mission_id', $mission->id)
            ->with('sender')
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->limit(50);

        if ($beforeId !== null) {
            $cursor = Message::whereKey($beforeId)
                ->where('mission_id', $mission->id)
                ->first();

            if ($cursor !== null) {
                $query->where('created_at', '<', $cursor->created_at);
            }
        }

        // Renvoyés du plus ancien au plus récent (ordre d'affichage chat).
        return $query->get()->reverse()->values();
    }
}
