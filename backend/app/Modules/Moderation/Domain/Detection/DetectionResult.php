<?php

namespace App\Modules\Moderation\Domain\Detection;

/**
 * Issue du pipeline de détection : décision + détails pour le journal
 * (`detection_events`) et l'appelant (masquage ou simple alerte).
 */
final readonly class DetectionResult
{
    public const CLEAN = 'clean';

    /** Contenu masqué : coordonnées détectées → on cache le texte. */
    public const MASKED = 'masked';

    /** Signalé sans masquer : demande de contact responsable,
     *  contournement… un humain décide dans le back-office. */
    public const FLAGGED = 'flagged';

    /**
     * @param  list<string>  $ruleHits  identifiants des règles touchées
     */
    public function __construct(
        public string $decision,
        public int $score,
        public array $ruleHits,
        public string $normalized,
        public string $analyzable,
    ) {}

    public function isClean(): bool
    {
        return $this->decision === self::CLEAN;
    }

    /** Vrai si le contenu doit être masqué (message remplacé). */
    public function isMasked(): bool
    {
        return $this->decision === self::MASKED;
    }

    /** Vrai si une alerte responsable doit être créée. */
    public function needsAlert(): bool
    {
        return $this->decision !== self::CLEAN;
    }
}
