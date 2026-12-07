<?php

namespace App\Modules\Requests\Presentation\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

/**
 * Déclaration d'une étape de mission (StepCreate du contrat).
 * Accepte JSON ou multipart (photo/justificatif optionnel ≤ 5 Mo).
 */
class DeclareStepRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true; // droits gérés par MissionPolicy::declareStep
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'kind' => ['required', 'string', 'in:in_progress,proof_deposited,on_the_way,delivered,confirmed,cancelled'],
            'note' => ['nullable', 'string', 'max:1000'],
            'file' => ['nullable', 'file', 'image', 'mimes:jpeg,png,webp', 'max:5120'],
        ];
    }
}
