<?php

namespace App\Modules\Moderation\Domain\Detection;

/**
 * Chaîne complète de détection (section 04.A) :
 *
 *   normaliser → règles et dictionnaire → score → décision
 *
 * Le tout est PUR (aucune base, aucun effet de bord) : c'est
 * `ScreenText` (couche Application) qui journalise dans
 * `detection_events`, gère la récidive et crée les alertes.
 *
 * Fragmentation : `$priorContext` reçoit le texte des derniers
 * messages du même expéditeur dans la mission — un numéro coupé en
 * plusieurs messages (« 90 12 » puis « 34 56 ») est détecté sur la
 * concaténation.
 */
final class DetectionPipeline
{
    public function __construct(
        private readonly ScoreCalculator $scorer,
        private readonly DecisionMaker $decisionMaker,
    ) {}

    /**
     * @param  string|null  $priorContext  messages récents du même
     *                                     expéditeur (fenêtre glissante), séparés par des espaces.
     */
    public function inspect(string $text, ?string $priorContext = null): DetectionResult
    {
        $raw = trim($text);

        // Le contexte récent est concaténé au nouveau texte : la
        // normalisation et les règles s'appliquent à l'ensemble.
        $combined = $priorContext !== null && trim($priorContext) !== ''
            ? trim($priorContext).' '.$raw
            : $raw;

        $normalized = Normalizer::normalize($combined);
        $analyzable = Normalizer::analyzable($normalized);

        ['hits' => $hits, 'score' => $score] = $this->scorer->score($analyzable);
        $decision = $this->decisionMaker->decide($hits, $score);

        return new DetectionResult(
            decision: $decision,
            score: $score,
            ruleHits: $hits,
            normalized: $normalized,
            analyzable: $analyzable,
        );
    }
}
