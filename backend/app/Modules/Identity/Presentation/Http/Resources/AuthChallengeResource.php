<?php

namespace App\Modules\Identity\Presentation\Http\Resources;

use App\Modules\Identity\Domain\Services\OtpCodeGenerator;
use App\Modules\Identity\Infrastructure\Models\AuthChallenge;
use App\Shared\Support\Privacy;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Défi OTP renvoyé par register/login/resend (schéma AuthChallenge du contrat).
 * `simulated_code` n'existe qu'en démonstration (OTP simulé 000000).
 *
 * @mixin AuthChallenge
 */
class AuthChallengeResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'challenge_id' => $this->id,
            'otp_sent_to_hint' => Privacy::maskEmail($this->email),
            'expires_in' => (int) config('relais.otp.ttl_seconds'),
            'attempts_left' => $this->attempts_left,
            // Démo uniquement : le vrai code ne sort JAMAIS de l'API en prod.
            'simulated_code' => app(OtpCodeGenerator::class)->isSimulated()
                ? (string) config('relais.otp.code')
                : null,
        ];
    }
}
