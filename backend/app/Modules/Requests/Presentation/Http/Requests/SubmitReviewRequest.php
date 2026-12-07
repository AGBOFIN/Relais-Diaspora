<?php

namespace App\Modules\Requests\Presentation\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

/** Avis client : note entière 1-5 + commentaire ≤ 1000 caractères. */
class SubmitReviewRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true; // droits gérés par MissionPolicy::review
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'rating' => ['required', 'integer', 'min:1', 'max:5'],
            'comment' => ['nullable', 'string', 'max:1000'],
        ];
    }
}
