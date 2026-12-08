<?php

namespace App\Modules\Identity\Presentation\Http\Resources;

use App\Modules\Identity\Infrastructure\Models\User;
use Illuminate\Http\Request;

/**
 * Schéma MeUser du contrat : User + `email`, exposé UNIQUEMENT au
 * titulaire (GET /auth/me, PATCH /auth/me 200). Jamais dans les listes.
 *
 * @mixin User
 */
class MeUserResource extends UserResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return parent::toArray($request) + [
            'email' => $this->email,
        ];
    }
}
