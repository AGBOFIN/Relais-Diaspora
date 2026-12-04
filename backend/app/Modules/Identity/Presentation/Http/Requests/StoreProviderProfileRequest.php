<?php

namespace App\Modules\Identity\Presentation\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

/**
 * POST /providers/me/profile — multipart conforme à ProviderProfileCreate.
 * `fictive_doc` : image fictive ≤ 5 Mo (jamais un document réel).
 */
class StoreProviderProfileRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'kind' => ['required', 'string', 'in:livreur,prestataire,gardien'],
            'city' => ['nullable', 'string', 'max:120'],
            'fictive_doc' => ['required', 'file', 'image', 'mimes:jpeg,png,webp', 'max:5120'],
        ];
    }
}
