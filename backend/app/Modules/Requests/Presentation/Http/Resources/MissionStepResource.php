<?php

namespace App\Modules\Requests\Presentation\Http\Resources;

use App\Modules\Requests\Infrastructure\Models\MissionStep;
use Illuminate\Http\Request as HttpRequest;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Étape de frise (schéma MissionStep du contrat). `proof` expose la
 * preuve photo quand l'étape en a une (disque privé, route authentifiée).
 *
 * @mixin MissionStep
 */
class MissionStepResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(HttpRequest $request): array
    {
        return [
            'id' => $this->id,
            'kind' => $this->kind->value,
            'note' => $this->note,
            'proof' => $this->whenLoaded('proof', fn () => $this->proof !== null
                ? ProofResource::make($this->proof)->resolve($request)
                : null),
            'created_at' => $this->created_at?->toISOString(),
        ];
    }
}
