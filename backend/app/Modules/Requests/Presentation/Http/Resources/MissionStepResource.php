<?php

namespace App\Modules\Requests\Presentation\Http\Resources;

use App\Modules\Requests\Infrastructure\Models\MissionStep;
use Illuminate\Http\Request as HttpRequest;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Étape de frise (schéma MissionStep du contrat). `proof` reste null
 * tant que le module des preuves n'est pas implémenté (lot suivant).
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
            'proof' => null,
            'created_at' => $this->created_at?->toISOString(),
        ];
    }
}
