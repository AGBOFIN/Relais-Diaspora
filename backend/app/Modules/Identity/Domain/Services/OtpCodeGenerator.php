<?php

namespace App\Modules\Identity\Domain\Services;

/**
 * Génère le code OTP à 6 chiffres.
 *
 * En environnements de démonstration (local, demo, testing) le code est
 * fixe et connu (contrat : `simulated_code` = 000000). Ailleurs, un code
 * aléatoire est généré — il devrait être envoyé par un vrai canal
 * (SMS/e-mail) dans un lot ultérieur.
 */
class OtpCodeGenerator
{
    /** Environnements où le code simulé est accepté. */
    private const SIMULATED_ENVS = ['local', 'demo', 'testing'];

    public function generate(): string
    {
        if ($this->isSimulated()) {
            return (string) config('relais.otp.code');
        }

        // random_int : aléa cryptographique, pas rand().
        return str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
    }

    /** true si le code fixe de démonstration est actif sur cet environnement. */
    public function isSimulated(): bool
    {
        return in_array((string) app()->environment(), self::SIMULATED_ENVS, true);
    }
}
