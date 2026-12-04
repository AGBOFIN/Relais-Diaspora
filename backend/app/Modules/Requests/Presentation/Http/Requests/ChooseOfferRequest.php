<?php

namespace App\Modules\Requests\Presentation\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

/**
 * Choix d'une offre (POST /requests/{id}/choose-offer) — corps du contrat.
 */
class ChooseOfferRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true; // propriété de la demande : policy RequestPolicy@chooseOffer
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'offer_id' => ['required', 'string', 'uuid'],
        ];
    }
}
