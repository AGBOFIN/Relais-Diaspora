<?php

namespace App\Modules\Moderation\Presentation\Http\Resources;

use App\Modules\Moderation\Infrastructure\Models\Alert;
use Illuminate\Http\Request as HttpRequest;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Alerte de modération (schéma Alert du contrat). L'auteur est exposé
 * par pseudonyme uniquement — jamais d'e-mail ni de téléphone.
 *
 * @mixin Alert
 */
class AlertResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(HttpRequest $request): array
    {
        return [
            'id' => $this->id,
            'user_pseudonym' => $this->user?->pseudonym,
            'mission_id' => $this->mission_id,
            'kind' => $this->kind,
            'score' => $this->score,
            'decision' => $this->decision,
            'body' => $this->body,
            'status' => $this->status,
            'created_at' => $this->created_at?->toISOString(),
        ];
    }
}
