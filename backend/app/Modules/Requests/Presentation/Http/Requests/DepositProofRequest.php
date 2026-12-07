<?php

namespace App\Modules\Requests\Presentation\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

/**
 * Dépôt d'une preuve photo (multipart : file requis ≤ 5 Mo,
 * JPEG/PNG/WebP + note optionnelle).
 */
class DepositProofRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true; // droits gérés par MissionPolicy::declareStep
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'file' => ['required', 'file', 'image', 'mimes:jpeg,png,webp', 'max:5120'],
            'note' => ['nullable', 'string', 'max:1000'],
        ];
    }
}
