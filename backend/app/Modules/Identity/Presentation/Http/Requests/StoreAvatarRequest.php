<?php

namespace App\Modules\Identity\Presentation\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

/**
 * POST /auth/me/avatar — multipart, champ `avatar`.
 * JPEG/PNG/WebP, 2 Mo max (plus strict que les 5 Mo du contrat : choix
 * documenté dans docs/ecarts-contrat.md — une photo de profil n'a pas
 * besoin de plus).
 */
class StoreAvatarRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'avatar' => ['required', 'file', 'image', 'mimes:jpeg,jpg,png,webp', 'max:2048'],
        ];
    }
}
