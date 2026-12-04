<?php

namespace App\Modules\Identity\Application\Actions;

use App\Modules\Identity\Domain\Exceptions\AuthChallengeNotFoundException;
use App\Modules\Identity\Domain\Services\OtpCodeGenerator;
use App\Modules\Identity\Infrastructure\Models\AuthChallenge;

/**
 * Renvoie un code OTP : prolonge le défi existant (même challenge_id,
 * tentatives conservées) comme le fait le mock frontend.
 * Un NOUVEAU code est généré à chaque renvoi.
 */
class ResendAuthChallenge
{
    public function __construct(private readonly OtpCodeGenerator $codes) {}

    public function execute(string $challengeId): AuthChallenge
    {
        $challenge = AuthChallenge::find($challengeId);

        if ($challenge === null || $challenge->consumed_at !== null) {
            throw new AuthChallengeNotFoundException;
        }

        $challenge->forceFill([
            'code' => $this->codes->generate(),
            'expires_at' => now()->addSeconds((int) config('relais.otp.ttl_seconds')),
        ])->save();

        return $challenge;
    }
}
