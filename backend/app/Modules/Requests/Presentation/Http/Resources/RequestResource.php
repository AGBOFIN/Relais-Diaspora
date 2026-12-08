<?php

namespace App\Modules\Requests\Presentation\Http\Resources;

use App\Modules\Requests\Domain\Enums\RequestType;
use App\Modules\Requests\Infrastructure\Models\Request;
use Illuminate\Http\Request as HttpRequest;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Représentation publique d'une demande (schéma Request du contrat).
 *
 * CONFIDENTIALITÉ :
 * - jamais l'e-mail/téléphone du client, seulement `client_pseudonym` ;
 * - pour une « maison », l'adresse exacte (`location`) n'est JAMAIS
 *   exposée ici : elle n'est révélée qu'au prestataire choisi, via
 *   `Mission.address` après le choix d'une offre.
 *
 * @mixin Request
 */
class RequestResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(HttpRequest $request): array
    {
        return [
            'id' => $this->id,
            'type' => $this->type->value,
            'title' => $this->title,
            'description' => $this->description,
            'budget_cap_xof' => $this->budget_cap_xof,
            // Adresse masquée pour les maisons : voir Mission.address.
            'location' => $this->type === RequestType::Maison ? null : $this->location,
            'deadline_at' => $this->deadline_at?->toISOString(),
            'status' => $this->status->value,
            'details' => $this->detailsForContract(),
            'client_pseudonym' => $this->client?->pseudonym,
            'created_at' => $this->created_at?->toISOString(),
        ];
    }

    /**
     * `details` conforme au contrat : pour une course, `items` vient de
     * la table request_items (source de vérité) ; les autres champs
     * propres au type sont relus depuis la colonne JSON.
     *
     * @return array<string, mixed>
     */
    private function detailsForContract(): array
    {
        $details = $this->details ?? [];

        if ($this->type === RequestType::Course) {
            $details['items'] = $this->items->map(fn ($item) => [
                'label' => $item->label,
                'quantity' => $item->quantity,
            ])->all();
        }

        return $details;
    }
}
