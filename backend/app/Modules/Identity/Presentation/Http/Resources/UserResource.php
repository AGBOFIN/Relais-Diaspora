<?php

namespace App\Modules\Identity\Presentation\Http\Resources;

use App\Modules\Identity\Infrastructure\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Représentation publique d'un utilisateur (schéma User du contrat).
 *
 * RÈGLE ABSOLUE : jamais d'e-mail ni de téléphone — même pour soi.
 * `additionalProperties: false` dans le contrat : seules ces 6 clés sortent.
 *
 * @mixin User
 */
class UserResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'pseudonym' => $this->pseudonym,
            'role' => $this->role->value,
            'status' => $this->status->value,
            'avatar_url' => $this->avatar_url,
            'rating_avg' => $this->rating_avg !== null ? (float) $this->rating_avg : null,
        ];
    }
}
