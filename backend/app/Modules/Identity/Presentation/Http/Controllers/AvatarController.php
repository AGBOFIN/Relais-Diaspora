<?php

namespace App\Modules\Identity\Presentation\Http\Controllers;

use App\Modules\Identity\Domain\Services\AvatarAccess;
use App\Modules\Identity\Infrastructure\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * GET /users/{user}/avatar — sert la photo de profil depuis le disque
 * privé. N'atteignable que via une URL signée à durée courte (émise par
 * UserResource::avatar_url) : signature + authentification requises.
 */
class AvatarController
{
    public function show(Request $request, User $user, AvatarAccess $access): StreamedResponse
    {
        $path = $user->avatar_url;

        abort_if(! is_string($path) || $path === '', 404);
        abort_unless($access->allows($request->user(), $user), 403);
        abort_unless(Storage::disk('private')->exists($path), 404);

        // no-store : la PWA ne doit jamais mettre ces images en cache
        // (elles sont personnelles et les URL signées expirent).
        return Storage::disk('private')->response($path, basename($path), [
            'Content-Type' => 'image/jpeg',
            'Cache-Control' => 'no-store',
        ]);
    }
}
