<?php

namespace App\Modules\Payment\Presentation\Http\Resources;

use App\Modules\Payment\Infrastructure\Models\Dispute;
use Illuminate\Http\Request as HttpRequest;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Litige (schéma Dispute du contrat) : l'auteur est exposé par
 * pseudonyme uniquement.
 *
 * @mixin Dispute
 */
class DisputeResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(HttpRequest $request): array
    {
        return [
            'id' => $this->id,
            'payment_id' => $this->payment_id,
            'mission_id' => $this->mission_id,
            'amount_xof' => $this->amount_xof,
            'reason' => $this->reason,
            'opened_by_pseudonym' => $this->opener?->pseudonym,
            'state' => $this->state,
            'decision' => $this->decision,
            'motive' => $this->motive,
            'created_at' => $this->created_at?->toISOString(),
        ];
    }
}
