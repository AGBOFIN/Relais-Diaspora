<?php

namespace App\Modules\Identity\Presentation\Http\Resources;

use App\Modules\Identity\Infrastructure\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\URL;

/**
 * Représentation publique d'un utilisateur (schéma User du contrat).
 *
 * RÈGLE ABSOLUE : jamais d'e-mail ni de téléphone — même pour soi.
 * `additionalProperties: false` dans le contrat : seules ces 6 clés sortent.
 *
 * @mixin User
 */
class UserResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'pseudonym' => $this->pseudonym,
            'role' => $this->role->value,
            'status' => $this->status->value,
            // `avatar_url` en base = chemin privé ; on n'expose jamais le
            // chemin brut mais une URL signée de courte durée vers
            // GET /users/{id}/avatar (contrôle d'accès + no-store côté serving).
            // On ne garde que path + query : l'URL absolue porterait le host
            // interne (ex. http://api:8000) inaccessible au navigateur ; la
            // signature dans la query reste valide (vérifiée côté serveur).
            'avatar_url' => $this->avatar_url !== null
                ? $this->signedAvatarPath()
                : null,
            'rating_avg' => $this->rating_avg !== null ? (float) $this->rating_avg : null,
        ];
    }

    /** URL signée réduite à son chemin + query (relative, same-origin). */
    private function signedAvatarPath(): string
    {
        $url = URL::temporarySignedRoute(
            'users.avatar',
            now()->addMinutes(5),
            ['user' => $this->id],
        );

        return (string) (parse_url($url, PHP_URL_PATH).'?'.parse_url($url, PHP_URL_QUERY));
    }
}
