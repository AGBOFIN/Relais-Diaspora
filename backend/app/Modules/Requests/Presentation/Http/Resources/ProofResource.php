<?php

namespace App\Modules\Requests\Presentation\Http\Resources;

use App\Modules\Requests\Infrastructure\Models\Proof;
use Illuminate\Http\Request as HttpRequest;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Preuve photo (schéma Proof du contrat). `url` pointe vers la route
 * authentifiée de la mission — jamais d'URL publique (disque privé).
 *
 * @mixin Proof
 */
class ProofResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(HttpRequest $request): array
    {
        return [
            'id' => $this->id,
            'url' => "/api/v1/missions/{$this->mission_id}/proofs/{$this->id}",
            'mime' => $this->mime,
            'size' => $this->size,
            'taken_at' => $this->taken_at?->toISOString(),
            'note' => $this->note,
        ];
    }
}
