<?php

namespace App\Modules\Requests\Presentation\Http\Resources;

use App\Modules\Requests\Infrastructure\Models\Mission;
use Illuminate\Http\Request as HttpRequest;

/**
 * Détail d'une mission (schéma MissionDetail du contrat = Mission +
 * steps + proofs + payment_state).
 *
 * @mixin Mission
 */
class MissionDetailResource extends MissionResource
{
    /** @return array<string, mixed> */
    public function toArray(HttpRequest $request): array
    {
        return parent::toArray($request) + [
            'steps' => MissionStepResource::collection($this->steps)->resolve($request),
            'proofs' => ProofResource::collection($this->proofs)->resolve($request),
            'payment_state' => $this->payment?->state->value,
        ];
    }
}
