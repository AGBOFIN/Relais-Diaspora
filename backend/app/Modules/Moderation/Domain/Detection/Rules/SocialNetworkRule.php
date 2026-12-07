<?php

namespace App\Modules\Moderation\Domain\Detection\Rules;

/**
 * Réseaux sociaux et messageries : whatsapp (et variantes « watsap »,
 * « whats app »), telegram, facebook, instagram, signal, snapchat,
 * tiktok, linkedin, twitter/x — plus la mention « @pseudo ».
 *
 * Négation : « pas de whatsapp », « no telegram », « sans insta » ne
 * déclenche PAS la règle (le contexte est vérifié avant le match).
 */
final class SocialNetworkRule implements ContactRule
{
    private const NEGATION = '/(?:pas|sans|jamais|no|not|never|ne pas|'
        .'do not|don\'t|n\'avez|na pas|pas de)\s+(?:de\s+|d\')?\w{0,12}\s*$/iu';

    public function id(): string
    {
        return 'social';
    }

    public function weight(): int
    {
        return 3;
    }

    public function matches(string $analyzable): bool
    {
        // Applications/messageries nommées (tolère les fautes usuelles).
        $apps = '/whats\s?ap{1,2}|watsap{1,2}|telegram|telegam|facebook|'
            .'instagram|insta\b|snapchat|signal|tiktok|linkedin|twitter|'
            .'\bsms\b|\bwhatsapp\b/iu';

        if (preg_match_all($apps, $analyzable, $m, PREG_OFFSET_CAPTURE) > 0) {
            foreach ($m[0] as [$hit, $offset]) {
                if (! $this->isNegated($analyzable, $offset)) {
                    return true;
                }
            }
        }

        // Mention « @pseudo » (handle de réseau social).
        return preg_match('/(?<![\w.+-])@[a-z0-9_][a-z0-9_.]{2,30}/iu', $analyzable) === 1;
    }

    /** Vrai si le match est précédé d'une négation proche (« pas de … »). */
    private function isNegated(string $text, int $offset): bool
    {
        // Fenêtre de ~25 caractères avant le terme détecté.
        $before = substr($text, max(0, $offset - 25), min(25, $offset));

        return preg_match(self::NEGATION, $before) === 1;
    }
}
