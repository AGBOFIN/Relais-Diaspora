<?php

namespace App\Modules\Identity\Application\Actions;

use App\Modules\Identity\Infrastructure\Models\AuthChallenge;
use App\Modules\Identity\Infrastructure\Models\User;
use App\Modules\Moderation\Application\Actions\ScreenText;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * PATCH /auth/me — pseudonyme immédiat, e-mail en deux temps.
 *
 * - `pseudonym` : validé par le détecteur de contacts (ScreenText) puis
 *   enregistré immédiatement. Une coordonnée → 422.
 * - `email` : jamais appliqué ici. La nouvelle adresse est rangée dans
 *   `pending_email` et un défi OTP est émis vers ELLE (le code simulé suit
 *   la même règle qu'à l'inscription). VerifyAuthChallenge ne l'applique
 *   qu'après OTP réussi ; l'ancienne adresse reste valable d'ici là.
 *
 * Retourne le défi OTP à renvoyer (202) ou null (200, pseudonyme seul).
 */
class UpdateMe
{
    public function __construct(
        private readonly ScreenText $screenText,
        private readonly IssueAuthChallenge $issueChallenge,
    ) {}

    /**
     * @param  array{pseudonym?: string, email?: string}  $data
     */
    public function execute(User $user, array $data): ?AuthChallenge
    {
        return DB::transaction(function () use ($user, $data) {
            $user = User::query()->lockForUpdate()->findOrFail($user->id);

            $pseudonym = $data['pseudonym'] ?? null;

            if (is_string($pseudonym) && $pseudonym !== '') {
                // Même règle que les textes libres : coordonnées → 422.
                $detection = $this->screenText->inspect(
                    $user,
                    null,
                    $pseudonym,
                    'profile',
                );

                if ($detection->blocked) {
                    throw ValidationException::withMessages([
                        'pseudonym' => ['Les coordonnées ne sont pas autorisées sur la plateforme.'],
                    ]);
                }

                $user->forceFill(['pseudonym' => $pseudonym])->save();
            }

            $emailChanged = false;
            $rawEmail = $data['email'] ?? null;

            if (is_string($rawEmail) && trim($rawEmail) !== '') {
                // Comparaison insensible à la casse : « A@x.com » puis
                // « a@x.com » ne doit pas déclencher un second défi.
                $newEmail = mb_strtolower(trim($rawEmail));

                if ($newEmail !== mb_strtolower((string) $user->email)) {
                    // Filet de sécurité : la FormRequest a déjà vérifié
                    // l'unicité, on re-vérifie sous verrou (course possible).
                    $taken = User::query()
                        ->where('email', $newEmail)
                        ->whereKeyNot($user->id)
                        ->exists();

                    if ($taken) {
                        // Message volontairement générique : pas d'énumération.
                        throw ValidationException::withMessages([
                            'email' => ['Cette adresse e-mail ne peut pas être utilisée.'],
                        ]);
                    }

                    $user->forceFill(['pending_email' => $newEmail])->save();
                    $emailChanged = true;
                }
            }

            if (! $emailChanged) {
                return null;
            }

            // Le défi porte la NOUVELLE adresse : c'est elle que l'OTP valide.
            return $this->issueChallenge->execute($user, $user->pending_email);
        });
    }
}
