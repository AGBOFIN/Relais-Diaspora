<?php

namespace App\Modules\Moderation\Application\Actions;

use App\Modules\Identity\Infrastructure\Models\User;
use App\Modules\Moderation\Infrastructure\Models\Alert;
use App\Modules\Requests\Infrastructure\Models\Mission;

/**
 * Enregistre une alerte de modération consécutive à une détection de
 * contacts (kind : masked_message | blocked_message |
 * repeated_detection). `mission` est nullable : les textes hors chat
 * (demande, offre, avis, profil) n'ont pas de mission associée.
 */
class RecordContactAlert
{
    public function execute(
        User $user,
        ?Mission $mission,
        string $kind,
        int $score,
        string $decision,
    ): Alert {
        return Alert::create([
            'user_id' => $user->id,
            'mission_id' => $mission?->id,
            'kind' => $kind,
            'score' => $score,
            'decision' => $decision,
            'status' => 'open',
        ]);
    }
}
