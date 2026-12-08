<?php

namespace App\Modules\Moderation\Domain\Detection\Rules;

/**
 * Adresse e-mail, y compris obfusquée : « arobase » et « point » sont
 * déjà convertis par le Normalizer ; les espaces autour de @ et .
 * sont tolérés.
 */
final class EmailRule implements ContactRule
{
    public function id(): string
    {
        return 'email';
    }

    public function weight(): int
    {
        return 4;
    }

    public function matches(string $analyzable): bool
    {
        return preg_match(
            '/[\w.+-]+\s*@\s*[\w-]+(?:\s*\.\s*[\w-]+)+/u',
            $analyzable,
        ) === 1;
    }
}
