<?php

namespace App\Modules\Identity\Presentation\Http\Resources;

use App\Modules\Identity\Infrastructure\Models\ProviderProfile;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Profil intervenant (schéma ProviderProfile du contrat).
 * Le pseudonyme du titulaire est public ; jamais son e-mail ni son téléphone.
 *
 * @mixin ProviderProfile
 */
class ProviderProfileResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'user_pseudonym' => $this->user?->pseudonym,
            'kind' => $this->kind->value,
            'status' => $this->status->value,
            'validated_at' => $this->validated_at?->toISOString(),
            'rating_avg' => $this->user?->rating_avg !== null
                ? (float) $this->user->rating_avg
                : null,
            'created_at' => $this->created_at?->toISOString(),
        ];
    }
}
