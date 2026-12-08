<?php

namespace App\Modules\Identity\Application\Actions;

use App\Modules\Identity\Infrastructure\Models\User;
use Illuminate\Support\Facades\Storage;

/**
 * DELETE /auth/me/avatar — suppression de la photo de profil.
 * Le fichier privé est effacé puis `avatar_url` repasse à null
 * (l'interface retombe sur les initiales).
 */
class DeleteAvatar
{
    public function execute(User $user): bool
    {
        $path = $user->avatar_url;

        if (! is_string($path) || $path === '') {
            return false; // 404 côté contrôleur : rien à supprimer.
        }

        Storage::disk('private')->delete($path);
        $user->forceFill(['avatar_url' => null])->save();

        return true;
    }
}
