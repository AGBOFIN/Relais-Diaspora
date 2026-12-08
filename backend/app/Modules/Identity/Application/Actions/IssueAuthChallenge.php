<?php

namespace App\Modules\Identity\Application\Actions;

use App\Modules\Identity\Domain\Services\OtpCodeGenerator;
use App\Modules\Identity\Infrastructure\Models\AuthChallenge;
use App\Modules\Identity\Infrastructure\Models\User;

/**
 * Émet un défi OTP pour un utilisateur (inscription ou connexion).
 * Code simulé en démonstration, aléatoire sinon (OtpCodeGenerator).
 */
class IssueAuthChallenge
{
    public function __construct(private readonly OtpCodeGenerator $codes) {}

    /**
     * @param  string|null  $email  Adresse à vérifier : par défaut celle du
     *                              compte ; une autre adresse (changement
     *                              d'e-mail via PATCH /auth/me) est possible.
     */
    public function execute(User $user, ?string $email = null): AuthChallenge
    {
        return AuthChallenge::create([
            'user_id' => $user->id,
            'email' => $email ?? $user->email,
            'code' => $this->codes->generate(),
            'attempts_left' => (int) config('relais.otp.max_attempts'),
            'expires_at' => now()->addSeconds((int) config('relais.otp.ttl_seconds')),
        ]);
    }
}
