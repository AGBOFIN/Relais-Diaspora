<?php

namespace App\Modules\Identity\Presentation\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

/**
 * PATCH /auth/me — corps conforme à UserUpdate (openapi.yaml).
 * Au moins un champ requis ; l'unicité ignore l'utilisateur courant.
 */
class UpdateMeRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        $userId = $this->user()?->id;

        return [
            // required_without : au moins l'un des deux champs doit être présent.
            'pseudonym' => [
                'required_without:email', 'string', 'min:3', 'max:40',
                'unique:users,pseudonym,'.$userId,
            ],
            'email' => [
                'required_without:pseudonym', 'string', 'email', 'max:190',
                'unique:users,email,'.$userId,
            ],
        ];
    }
}
