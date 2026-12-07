<?php

namespace App\Modules\Moderation\Domain\Detection\Rules;

/**
 * Demande explicite du contact d'un responsable : « donne-moi le
 * numéro du responsable », « give me your manager's contact »,
 * « parle au propriétaire », « contact the owner »… FR + EN.
 *
 * Deux conditions : un mot « rôle » (responsable, proprio, gérant,
 * manager, owner…) ET une intention de contact (numéro, contact,
 * téléphone, parle à, talk to, donne-moi…) dans une fenêtre de ±45
 * caractères. « je parle du chef » (sans intention de contact) ne
 * déclenche pas la règle.
 */
final class ManagerContactRule implements ContactRule
{
    /** Rôles visés (français + anglais, formes usuelles). */
    private const ROLE = 'responsable|proprietaire|proprio|gerant|chef|patron|'
        .'hote|logeur|bailleur|superviseur|manager|owner|boss|landlord|'
        .'supervisor|host|receptionniste|gardien|employe|staff';

    /** Intentions de contact (nom de canal ou verbe directif). */
    private const INTENT = 'numero|contact|telephone|phone|number|whatsapp|'
        .'mail|email|adresse|sms|parle|parler|talk|speaking|give me|donne|'
        .'donner|fournis|fournir|contacte|contactez|joindre|call|appelle|'
        .'appeler|text|message';

    /** Demi-fenêtre d'analyse autour du rôle (caractères). */
    private const WINDOW = 45;

    public function id(): string
    {
        return 'manager_contact';
    }

    public function weight(): int
    {
        return 2;
    }

    public function matches(string $analyzable): bool
    {
        if (preg_match_all('/\b(?:'.self::ROLE.')\b/iu', $analyzable, $m, PREG_OFFSET_CAPTURE) === 0) {
            return false;
        }

        foreach ($m[0] as [, $offset]) {
            $from = max(0, $offset - self::WINDOW);
            $window = substr($analyzable, $from, $offset - $from + self::WINDOW + 20);

            if (preg_match('/\b(?:'.self::INTENT.')\b/iu', $window) === 1) {
                return true;
            }
        }

        return false;
    }
}
