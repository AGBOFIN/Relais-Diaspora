<?php

namespace App\Modules\Moderation\Domain\Detection;

/**
 * Étape « décision » : transforme score + règles touchées en décision
 * métier — `clean`, `masked` (masquer et avertir) ou `flagged`
 * (créer une alerte pour le responsable, contenu conservé).
 */
final class DecisionMaker
{
    public function __construct(
        private readonly ScoreCalculator $scorer,
    ) {}

    /**
     * @param  list<string>  $hits
     */
    public function decide(array $hits, int $score): string
    {
        if ($hits === []) {
            return DetectionResult::CLEAN;
        }

        // Coordonnée partageable → masquer le contenu.
        if ($this->scorer->hasHardHit($hits)) {
            return DetectionResult::MASKED;
        }

        // Signal faible (contact responsable, contournement) → alerte.
        return DetectionResult::FLAGGED;
    }
}
