<?php

namespace App\Modules\Moderation\Domain\Detection\Rules;

/**
 * Lien externe : URL explicite (http(s)://, www.) ou nom de domaine
 * suivi d'un TLD courant (y compris « site point com » normalisé en
 * « site.com »). Les TLD très courts sont limités à une liste pour
 * éviter les faux positifs (« etc. fr »…).
 */
final class LinkRule implements ContactRule
{
    /** TLD surveillés (liens de contact classiques + contexte africain). */
    private const TLDS = 'com|net|org|fr|tg|io|co|app|dev|me|info|biz|link|site|online|store';

    public function id(): string
    {
        return 'link';
    }

    public function weight(): int
    {
        return 3;
    }

    public function matches(string $analyzable): bool
    {
        // URL, préfixe www ou raccourcisseur connu (bit.ly, t.co…).
        if (preg_match(
            '~https?://|www\.\S|www \S|bit\.ly|tinyurl|t\.co|goo\.gl|'
            .'ow\.ly|is\.gd|cutt\.ly|rb\.gy~iu',
            $analyzable,
        ) === 1) {
            return true;
        }

        // Domaine « mot.tld » (le « point » obfusqué est déjà un point).
        return preg_match(
            '/[a-z0-9][a-z0-9-]*\.('.self::TLDS.')(?![a-z0-9])/iu',
            $analyzable,
        ) === 1;
    }
}
