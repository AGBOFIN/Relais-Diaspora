<?php

namespace App\Modules\Payment\Presentation\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

/** Ouverture d'un litige : motif de 10 à 1000 caractères. */
class OpenDisputeRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true; // droits gérés par PaymentPolicy::dispute
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'reason' => ['required', 'string', 'min:10', 'max:1000'],
        ];
    }
}
