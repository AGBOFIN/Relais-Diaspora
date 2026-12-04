<?php

namespace App\Modules\Requests\Domain\Services;

/**
 * Implémentation temporaire : ne détecte rien. Sera remplacée par le
 * détecteur du module Moderation (lot ultérieur) via le conteneur.
 */
final class NoopContactDetector implements ContactDetector
{
    public function inspect(string $text): ?string
    {
        return null;
    }
}
