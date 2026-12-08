<?php

namespace App\Modules\Requests\Presentation\Http\Resources;

use App\Modules\Requests\Infrastructure\Models\Offer;
use Illuminate\Http\Request as HttpRequest;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Offre publique (schéma Offer du contrat). Seul le PSEUDONYME du
 * prestataire et sa note moyenne sortent — jamais ses coordonnées.
 * `note` (texte libre du prestataire) n'est pas dans le schéma : on ne
 * l'expose pas.
 *
 * @mixin Offer
 */
class OfferResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(HttpRequest $request): array
    {
        return [
            'id' => $this->id,
            'request_id' => $this->request_id,
            'provider_pseudonym' => $this->provider?->pseudonym,
            'provider_rating' => $this->provider?->rating_avg !== null
                ? (float) $this->provider->rating_avg
                : null,
            'price_xof' => $this->price_xof,
            'delay_hours' => $this->delay_hours,
            'status' => $this->status->value,
            'created_at' => $this->created_at?->toISOString(),
        ];
    }
}
