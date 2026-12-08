<?php

namespace App\Modules\Requests\Presentation\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

/** Saisie du code de remise par l'intervenant (4-12 caractères). */
class VerifyDeliveryCodeRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true; // droits gérés par MissionPolicy::verifyDeliveryCode
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'code' => ['required', 'string', 'min:4', 'max:12'],
        ];
    }
}
