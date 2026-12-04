<?php

namespace App\Modules\Requests\Presentation\Http\Resources;

use App\Modules\Requests\Domain\Enums\RequestType;
use App\Modules\Requests\Infrastructure\Models\Mission;
use Illuminate\Http\Request as HttpRequest;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Mission (schéma Mission du contrat).
 *
 * `my_role` et `counterparty_pseudonym` dépendent du lecteur : le client
 * voit le pseudonyme du prestataire, le prestataire voit celui du client.
 * `address` : pour une « maison », l'adresse exacte de la demande —
 * révélée ici uniquement car la mission n'existe qu'après le choix d'une
 * offre (les autres types n'ont pas d'adresse à protéger).
 *
 * @mixin Mission
 */
class MissionResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(HttpRequest $request): array
    {
        $viewer = $request->user();
        $isProvider = $viewer?->id === $this->provider_id;

        return [
            'id' => $this->id,
            'request_id' => $this->request_id,
            'status' => $this->status->value,
            'title' => $this->title,
            'type' => $this->type->value,
            'price_xof' => $this->price_xof,
            'counterparty_pseudonym' => $isProvider
                ? $this->client?->pseudonym
                : $this->provider?->pseudonym,
            'my_role' => $isProvider ? 'provider' : 'client',
            // Adresse révélée seulement pour les maisons, post-choix d'offre.
            'address' => $this->type === RequestType::Maison
                ? $this->request?->location
                : null,
            'created_at' => $this->created_at?->toISOString(),
        ];
    }
}
