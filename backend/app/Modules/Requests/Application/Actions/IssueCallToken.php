<?php

namespace App\Modules\Requests\Application\Actions;

use App\Modules\Identity\Infrastructure\Models\User;
use App\Modules\Requests\Infrastructure\Models\Mission;
use Illuminate\Support\Str;

/**
 * Jeton d'appel audio LiveKit — SIMULÉ pour ce lot : aucun serveur
 * LiveKit n'est branché, on retourne un jeton opaque et la room
 * `mission-{id}`. L'identité est le pseudonyme (jamais l'e-mail).
 * La signature JWT réelle viendra avec les identifiants LiveKit.
 */
class IssueCallToken
{
    /** @return array{token: string, url: string, room: string, identity: string, expires_at: string} */
    public function execute(Mission $mission, User $participant): array
    {
        return [
            'token' => 'lk_sim_'.Str::random(48),
            'url' => (string) config('services.livekit.url', 'ws://localhost:7880'),
            'room' => 'mission-'.$mission->id,
            'identity' => $participant->pseudonym,
            'expires_at' => now()->addMinutes(10)->toISOString(),
        ];
    }
}
