<?php

namespace App\Modules\Payment\Presentation\Http\Resources;

use App\Modules\Payment\Infrastructure\Models\Payment;
use Illuminate\Http\Request as HttpRequest;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Paiement (schéma Payment du contrat) : état courant + frise
 * `timeline`. Les OTP (`remise_otp`, `reception_otp`) et la clé
 * d'idempotence ne sortent JAMAIS (aussi masqués côté modèle).
 *
 * @mixin Payment
 */
class PaymentResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(HttpRequest $request): array
    {
        return [
            'id' => $this->id,
            'mission_id' => $this->mission_id,
            'amount_xof' => $this->amount_xof,
            'state' => $this->state->value,
            'reference' => $this->reference,
            'created_at' => $this->created_at?->toISOString(),
            'timeline' => collect($this->timeline ?? [])->map(fn (array $entry) => [
                'state' => $entry['state'],
                'at' => $entry['at'],
            ])->all(),
        ];
    }
}
