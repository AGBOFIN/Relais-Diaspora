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

    public function execute(User $user): AuthChallenge
    {
        return AuthChallenge::create([
            'user_id' => $user->id,
            'email' => $user->email,
            'code' => $this->codes->generate(),
            'attempts_left' => (int) config('relais.otp.max_attempts'),
            'expires_at' => now()->addSeconds((int) config('relais.otp.ttl_seconds')),
        ]);
    }
}
