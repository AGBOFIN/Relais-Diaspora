<?php

namespace App\Modules\Moderation\Domain\Detection\Rules;

/**
 * Numéro de téléphone, même déguisé : après normalisation et collage
 * des séparateurs, on cherche une suite de 8 à 15 chiffres (numéros
 * togolais = 8 chiffres, formats internationaux jusqu'à 15).
 * Les prix, dates et références sont déjà blanchis par Normalizer.
 */
final class PhoneRule implements ContactRule
{
    public function id(): string
    {
        return 'phone';
    }

    public function weight(): int
    {
        return 5;
    }

    public function matches(string $analyzable): bool
    {
        // Suite de 8-15 chiffres non enchâssée dans un mot plus long.
        // `+` et `00` ont déjà été fusionnés avec les chiffres.
        return preg_match('/(?<![a-z0-9])\+?\d{8,15}(?![a-z0-9])/u', $analyzable) === 1;
    }
}
