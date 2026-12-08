<?php

namespace App\Modules\Identity\Presentation\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

/**
 * POST /manager/providers/{id}/validate — corps conforme au contrat.
 */
class ValidateProviderProfileRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'decision' => ['required', 'string', 'in:validated,rejected'],
            'motive' => ['nullable', 'string', 'max:500'],
        ];
    }
}
