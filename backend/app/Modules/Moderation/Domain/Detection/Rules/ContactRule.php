<?php

namespace App\Modules\Moderation\Domain\Detection\Rules;

/**
 * Règle de détection : inspecte le texte « analysable » (normalisé,
 * spans protégés blanchis, chiffres consolidés) et indique si elle
 * se déclenche. Chaque règle a un identifiant (journalisé dans
 * `rule_hits`) et un poids pour le score.
 */
interface ContactRule
{
    /** Identifiant stable, stocké dans detection_events.rule_hits. */
    public function id(): string;

    /** Poids ajouté au score quand la règle se déclenche. */
    public function weight(): int;

    /** Vrai si la règle se déclenche sur le texte analysable. */
    public function matches(string $analyzable): bool;
}
