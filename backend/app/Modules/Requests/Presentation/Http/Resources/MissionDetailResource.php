<?php

namespace App\Modules\Requests\Presentation\Http\Resources;

use App\Modules\Requests\Infrastructure\Models\Mission;
use Illuminate\Http\Request as HttpRequest;

/**
 * Détail d'une mission (schéma MissionDetail du contrat = Mission +
 * steps + proofs + payment_state). Preuves et paiement arrivent aux
 * lots suivants : listes vides / null conformes au schéma.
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
            'proofs' => [],
            'payment_state' => null,
        ];
    }
}
