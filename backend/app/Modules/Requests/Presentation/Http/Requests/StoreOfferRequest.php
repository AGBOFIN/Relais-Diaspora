<?php

namespace App\Modules\Requests\Presentation\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

/**
 * Proposition d'offre (POST /requests/{id}/offers) — OfferCreate du contrat.
 */
class StoreOfferRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true; // rôle provider + profil validé : policy + middleware
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'price_xof' => ['required', 'integer', 'min:1'],
            'delay_hours' => ['required', 'integer', 'min:1', 'max:720'],
            'note' => ['nullable', 'string', 'max:1000'],
        ];
    }
}
