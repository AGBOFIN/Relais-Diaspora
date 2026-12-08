<?php

namespace App\Modules\Requests\Domain\Services;

/**
 * Résultat de l'inspection d'un texte libre par le ContactDetector.
 *
 * `score` cumule les poids des règles touchées ; `blocked` indique que
 * le contenu ne doit pas être conservé tel quel (message remplacé par
 * l'avertissement, ou requête refusée hors chat). `decision` vaut
 * `clean` | `masked` | `flagged` (cf. DetectionResult côté Moderation).
 */
final readonly class ContactDetection
{
    /** Avertissement renvoyé à la place d'un contenu masqué. */
    public const MASK_WARNING = 'Les coordonnées ne sont pas autorisées sur la plateforme';

    /**
     * @param  list<string>  $ruleHits
     */
    public function __construct(
        public int $score,
        public bool $blocked,
        public string $decision = 'clean',
        public array $ruleHits = [],
    ) {}

    /** Texte propre : aucun motif détecté. */
    public static function clean(): self
    {
        return new self(score: 0, blocked: false);
    }
}
