<?php

namespace App\Modules\Moderation\Application\Actions;

use App\Modules\Identity\Infrastructure\Models\User;
use App\Modules\Moderation\Infrastructure\Models\Alert;
use App\Modules\Requests\Infrastructure\Models\Mission;
use Illuminate\Support\Facades\DB;

/**
 * Signalement utilisateur d'une mission : crée une alerte `user_report`
 * visible dans le back-office (`GET /manager/alerts`), sans bloquer
 * la mission — un responsable décide de la suite.
 */
class ReportMission
{
    public function execute(User $user, Mission $mission, string $body): Alert
    {
        return DB::transaction(function () use ($user, $mission, $body) {
            return Alert::create([
                'user_id' => $user->id,
                'mission_id' => $mission->id,
                // kind dédié au signalement (hors détection automatique).
                'kind' => 'user_report',
                'score' => 0,
                'decision' => 'report',
                'body' => $body,
                'status' => 'open',
            ]);
        });
    }
}
