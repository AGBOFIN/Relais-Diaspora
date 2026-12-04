<?php

namespace App\Modules\Identity\Presentation\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

/**
 * POST /auth/register — corps conforme à RegisterRequest (openapi.yaml).
 */
class RegisterRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'pseudonym' => ['required', 'string', 'min:3', 'max:40', 'unique:users,pseudonym'],
            'email' => ['required', 'string', 'email', 'max:190', 'unique:users,email'],
            'phone' => ['nullable', 'string', 'max:30'],
            'password' => ['required', 'string', 'min:10', 'confirmed'],
            'consent' => ['required', 'accepted'],
            'role_hint' => ['nullable', 'string', 'in:client,provider'],
        ];
    }
}
