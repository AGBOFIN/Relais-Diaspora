<?php

namespace App\Modules\Moderation\Domain\Detection;

use App\Modules\Moderation\Domain\Detection\Rules\BypassRule;
use App\Modules\Moderation\Domain\Detection\Rules\ContactRule;
use App\Modules\Moderation\Domain\Detection\Rules\EmailRule;
use App\Modules\Moderation\Domain\Detection\Rules\LinkRule;
use App\Modules\Moderation\Domain\Detection\Rules\ManagerContactRule;
use App\Modules\Moderation\Domain\Detection\Rules\PhoneRule;
use App\Modules\Moderation\Domain\Detection\Rules\SocialNetworkRule;

/**
 * Étape « règles et dictionnaire → score » de la chaîne : applique
 * chaque règle sur le texte analysable et cumule les poids.
 */
final class ScoreCalculator
{
    /** Règles « dures » : leur simple présence masque le contenu. */
    private const HARD_RULES = ['phone', 'email', 'link', 'social'];

    /** @return list<ContactRule> */
    public function rules(): array
    {
        return [
            new PhoneRule,
            new EmailRule,
            new LinkRule,
            new SocialNetworkRule,
            new ManagerContactRule,
            new BypassRule,
        ];
    }

    /**
     * @return array{hits: list<string>, score: int}
     */
    public function score(string $analyzable): array
    {
        $hits = [];
        $score = 0;

        foreach ($this->rules() as $rule) {
            if ($rule->matches($analyzable)) {
                $hits[] = $rule->id();
                $score += $rule->weight();
            }
        }

        return ['hits' => $hits, 'score' => $score];
    }

    /**
     * Vrai si au moins une règle « dure » (coordonnée partageable) a
     * été déclenchée — la demande de contact responsable et le
     * contournement relèvent de l'alerte sans masquage.
     *
     * @param  list<string>  $hits
     */
    public function hasHardHit(array $hits): bool
    {
        return array_intersect($hits, self::HARD_RULES) !== [];
    }
}
