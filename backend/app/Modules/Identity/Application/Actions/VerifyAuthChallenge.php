<?php

namespace App\Modules\Identity\Application\Actions;

use App\Modules\Identity\Domain\Enums\UserRole;
use App\Modules\Identity\Domain\Enums\UserStatus;
use App\Modules\Identity\Domain\Exceptions\AuthChallengeInvalidException;
use App\Modules\Identity\Domain\Exceptions\InvalidOtpCodeException;
use App\Modules\Identity\Domain\Exceptions\OtpAttemptsExceededException;
use App\Modules\Identity\Infrastructure\Models\AuthChallenge;
use App\Modules\Identity\Infrastructure\Models\User;

/**
 * Vérifie un code OTP puis émet un jeton Sanctum révocable.
 *
 * Règle de statut : un client devient `active` dès l'OTP validé ;
 * un provider reste `pending` jusqu'à la validation de son profil
 * par un responsable (cf. openapi.yaml, POST /providers/me/profile).
 */
class VerifyAuthChallenge
{
    /**
     * @return array{0: User, 1: string} utilisateur + jeton en clair
     */
    public function execute(string $challengeId, string $code): array
    {
        $challenge = AuthChallenge::find($challengeId);

        // Défi inconnu, expiré ou déjà consommé : même réponse 401 (pas d'énumération).
        if ($challenge === null
            || $challenge->consumed_at !== null
            || $challenge->expires_at->isPast()) {
            throw new AuthChallengeInvalidException;
        }

        if ($challenge->attempts_left <= 0) {
            throw new OtpAttemptsExceededException;
        }

        if (! hash_equals((string) $challenge->code, $code)) {
            $challenge->decrement('attempts_left');

            throw new InvalidOtpCodeException($challenge->attempts_left);
        }

        // Code correct : le défi est consommé, il ne peut plus servir.
        $challenge->forceFill(['consumed_at' => now()])->save();

        $user = $challenge->user;

        // Changement d'e-mail en attente (PATCH /auth/me) : le défi ne
        // l'applique que si son adresse correspond à `pending_email` —
        // un défi de login (ancienne adresse) ne valide jamais le changement.
        $pendingEmail = $user->pending_email;
        $applyPendingEmail = is_string($pendingEmail)
            && $pendingEmail !== ''
            && mb_strtolower($challenge->email) === mb_strtolower($pendingEmail);

        $user->forceFill([
            'email_verified_at' => $user->email_verified_at ?? now(),
            // Un intervenant reste « pending » tant que son profil n'est pas validé.
            'status' => $user->role === UserRole::Provider
                ? UserStatus::Pending
                : UserStatus::Active,
            ...($applyPendingEmail ? [
                'email' => $pendingEmail,
                'pending_email' => null,
            ] : []),
        ])->save();

        // Jeton Sanctum personnel, révocable à la déconnexion (logout).
        $token = $user->createToken('pwa')->plainTextToken;

        return [$user, $token];
    }
}
