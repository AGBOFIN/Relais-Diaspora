<?php

namespace App\Shared\Support;

/**
 * Masquage des coordonnées personnelles (règle n°1 du projet :
 * jamais d'e-mail ni de téléphone d'un tiers dans les réponses).
 */
final class Privacy
{
    /**
     * « client@demo.test » → « c***@demo.test » (même format que les mocks).
     */
    public static function maskEmail(string $email): string
    {
        $masked = preg_replace('/^(.{1}).*(@.*)$/', '$1***$2', $email);

        return is_string($masked) ? $masked : '***';
    }
}
