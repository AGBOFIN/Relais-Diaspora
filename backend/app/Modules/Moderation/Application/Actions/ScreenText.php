<?php

namespace App\Modules\Moderation\Application\Actions;

use App\Modules\Identity\Domain\Enums\UserStatus;
use App\Modules\Identity\Infrastructure\Models\User;
use App\Modules\Moderation\Domain\Detection\DetectionPipeline;
use App\Modules\Moderation\Domain\Detection\DetectionResult;
use App\Modules\Moderation\Infrastructure\Models\DetectionEvent;
use App\Modules\Requests\Domain\Services\ContactDetection;
use App\Modules\Requests\Domain\Services\ContactDetector;
use App\Modules\Requests\Infrastructure\Models\Mission;
use App\Shared\Support\Settings;

/**
 * Point d'entrée unique de la détection de contacts (section 04.A) :
 *
 *   1. DetectionPipeline (pur) : normaliser → règles → score → décision ;
 *   2. journal : une ligne `detection_events` (hash du brut, jamais
 *      le texte) pour CHAQUE inspection, même propre ;
 *   3. récidive : N détections dans F jours (settings) → compte
 *      « restricted » + alerte `repeated_detection` (décision humaine) ;
 *   4. alerte responsable pour toute décision non « clean ».
 *
 * Le résultat (`ContactDetection`) dit à l'appelant quoi faire :
 * `blocked` = masquer le contenu, sinon alerte seule.
 */
class ScreenText implements ContactDetector
{
    public function __construct(
        private readonly DetectionPipeline $pipeline,
        private readonly RecordContactAlert $recordAlert,
    ) {}

    public function inspect(
        User $user,
        ?Mission $mission,
        string $text,
        string $source = 'text',
        ?string $priorContext = null,
    ): ContactDetection {
        $result = $this->pipeline->inspect($text, $priorContext);

        $this->journalize($user, $mission, $text, $source, $result);

        if ($result->needsAlert()) {
            $this->recordAlert->execute(
                $user,
                $mission,
                $this->alertKind($result),
                $result->score,
                $result->decision === DetectionResult::MASKED ? 'blocked' : 'flagged',
            );
        }

        if ($result->needsAlert()) {
            $this->applyRecidive($user, $mission);
        }

        return new ContactDetection(
            score: $result->score,
            blocked: $result->isMasked(),
            decision: $result->decision,
            ruleHits: $result->ruleHits,
        );
    }

    /**
     * Journalise l'inspection : SHA-256 du texte BRUT (jamais le texte),
     * forme normalisée, règles touchées, score, décision.
     */
    private function journalize(
        User $user,
        ?Mission $mission,
        string $text,
        string $source,
        DetectionResult $result,
    ): void {
        DetectionEvent::create([
            'user_id' => $user->id,
            'mission_id' => $mission?->id,
            'source' => $source,
            'raw_hash' => hash('sha256', $text),
            'normalized' => $result->normalized,
            'rule_hits' => $result->ruleHits,
            'score' => $result->score,
            'decision' => $result->decision,
        ]);
    }

    /**
     * Récidive : `detection.recidive_threshold` détections (non cleanes)
     * dans `detection.recidive_window_days` jours → compte « restricted »
     * + alerte `repeated_detection`. La levée est manuelle (back-office).
     */
    private function applyRecidive(User $user, ?Mission $mission): void
    {
        $threshold = Settings::getInt('detection.recidive_threshold', 3);
        $windowDays = Settings::getInt('detection.recidive_window_days', 7);

        $count = DetectionEvent::query()
            ->where('user_id', $user->id)
            ->where('decision', '!=', DetectionResult::CLEAN)
            ->where('created_at', '>=', now()->subDays($windowDays))
            ->count();

        if ($count < $threshold || $user->status === UserStatus::Restricted) {
            return;
        }

        $user->forceFill(['status' => UserStatus::Restricted])->save();

        $this->recordAlert->execute(
            $user,
            $mission,
            'repeated_detection',
            $count,
            'restricted',
        );
    }

    /**
     * Kind d'alerte compatible avec l'enum du contrat
     * (masked_message | blocked_message | repeated_detection) :
     * masqué → blocked_message, signalé → masked_message.
     */
    private function alertKind(DetectionResult $result): string
    {
        return $result->isMasked() ? 'blocked_message' : 'masked_message';
    }
}
