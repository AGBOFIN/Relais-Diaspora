<?php

namespace App\Modules\Moderation\Domain\Detection\Rules;

/**
 * Demande de contournement : l'utilisateur cherche à sortir du cadre
 * de la plateforme. Quatre familles de formulations :
 *
 *  1. sortie explicite (« hors de l'appli », « en dehors de l'app »,
 *     « outside the app », « off the platform ») ;
 *  2. poursuite sur un autre canal (« on continue sur whatsapp »,
 *     « continue ailleurs », « reste pas sur l'appli ») ;
 *  3. verbe de communication + canal privé (« parle-moi en privé »,
 *     « on se retrouve en direct », « par message direct », « en dm ») ;
 *  4. coordonnée « en deux temps » : le message promet un numéro ou
 *     un contact fragmenté (« mon numéro finit par… », « je t'envoie
 *     le début après », « la suite plus tard ») — décision `flagged`
 *     car le message ne contient pas encore la coordonnée.
 *
 * Les formes interrogatives (« on continue en dehors de l'app ? »)
 * sont couvertes : la ponctuation n'est pas un obstacle aux motifs.
 */
final class BypassRule implements ContactRule
{
    /** Canaux de contournement cités dans les formulations. */
    private const CHANNELS = 'whatsapp|watsap|whatsap|telegram|signal|'
        .'facebook|instagram|insta|snapchat|tiktok|sms|mms';

    /** Plateformes citées comme « sortie ». */
    private const PLATFORMS = 'appli|application|plateforme|platform|site|app';

    /** Canal privé (hors plateformes connues). `direct` seul est
     *  admis car les tournures « appelle direct », « parle direct »
     *  sont des contournements nets — le verbe de communication
     *  exigé à proximité écarte « train direct », « vol direct ». */
    private const PRIVATE_CHANNELS = 'en\s+prive|en\s+direct|\\bdirect\\b|en\s+live|ailleurs|'
        .'par\s+message\s+direct|message\s+direct|en\s+dm|par\s+dm|\bdm\b|'
        .'par\s+mp|en\s+mp|dans\s+(?:mon\s+|ma\s+|ta\s+|sa\s+|votre\s+|notre\s+)?'
        .'(?:dm|inbox|boite\s+aux?\s+lettres)';

    /** Mots « contact » : exigés pour la famille « en deux temps ». */
    private const CONTACT_WORDS = 'numero|num|phone|telephone|tel|contact|'
        .self::CHANNELS.'|mail|e-?mail';

    /** Adverbes de report : « après », « plus tard », « demain »… */
    private const DEFERRED_TIME = 'apres|plus\s+tard|ensuite|demain|'
        .'tout\s+a\s+l[\s\']?heure';

    /** Morceaux de coordonnée : « le début », « la suite », « le reste ». */
    private const DEFERRED_PART = 'le\s+debut|la\s+suite|le\s+reste|la\s+fin';

    /** Verbes d'envoi de contact. */
    private const SEND_VERBS = 'envoie[rz]?|enverrai|enverra|envoies|'
        .'donne[rz]?|donnerai|donnera|passe[rz]?|passerai|'
        .'communique[rz]?|file[rz]?|retransmet[tz]?';

    public function id(): string
    {
        return 'bypass';
    }

    public function weight(): int
    {
        return 3;
    }

    public function matches(string $analyzable): bool
    {
        // Familles 1 à 3 : motifs directs.
        $patterns = [
            // 1) Sortie explicite de la plateforme (FR/EN).
            '~(?:hors\s+de|en\s+dehors\s+de|outside|off)\s+'
                .'(?:l\'|la\s+|le\s+|cette\s+|the\s+|this\s+)?(?:'.self::PLATFORMS.')\b~iu',

            // 2) Poursuite sur un autre canal ou « ailleurs ».
            '~continue[rz]?\s+(?:\w+\s+){0,3}(?:sur|par|via|on|en|dans)\s+'
                .'(?:'.self::CHANNELS.'|ailleurs|directement|'
                .'en\s+prive|en\s+dm|par\s+dm|message\s+direct|'
                .'le\s+net|internet)~iu',

            // 3) « reste pas sur l'appli » / « don't stay on the app ».
            '~(?:reste[rz]?|stay|staying|remain(?:s|ing)?)\s+\w{0,10}\s*'
                .'(?:sur|on|dans)\s+(?:l\'|la\s+|le\s+|the\s+|cette\s+|this\s+)?'
                .'(?:'.self::PLATFORMS.')\b~iu',

            // 4) Verbe de communication + canal privé, dans un rayon
            //    de ~45 caractères (« parle-moi en privé », « on se
            //    retrouve en direct », « écris-moi par mp »).
            '~(?:parle[rz]?|parler|contact[ez]?|contactez|ecri[tsz]?|'
                .'ecrire|ecrivez|join[dt]|joindre|joignez|'
                .'appel[ez]?|appelle[rz]?|discute[rz]?|discuter|'
                .'chat[tez]?|chatter|retrouve[ez]?|retrouver|'
                .'bavard[ez]?|message[rz]?|envoie[rz]?|enverrai|enverra|'
                .'diffuse[rz]?)[\w\s\'.,!?\-–]{0,45}\b(?:'
                .self::PRIVATE_CHANNELS.')\b~iu',
        ];

        foreach ($patterns as $pattern) {
            if (preg_match($pattern, $analyzable) === 1) {
                return true;
            }
        }

        // Famille 4 : coordonnée « en deux temps ». On exige un mot de
        // contact dans le message pour ne pas flagger « je t'envoie
        // les photos après » ou « je vous envoie la suite du devis ».
        if (preg_match('~\b(?:'.self::CONTACT_WORDS.')\b~iu', $analyzable) !== 1) {
            return false;
        }

        return preg_match(
            // « finit par », « termine à », « s'arrête vers »…
            '~\b(?:finit|termine|s\'?arrete|s\'?arr[êe]te)\s+'
                .'(?:par|a|à|vers)\b~iu',
            $analyzable,
        ) === 1
            // « je t'envoie … après / plus tard / demain », y compris
            // « … le début / la suite / le reste … après ».
            || preg_match(
                '~\b(?:'.self::SEND_VERBS.')\b[\w\s\'.,!?\-–]{0,60}'
                    .'(?:(?:'.self::DEFERRED_TIME.')\b'
                    .'|(?:'.self::DEFERRED_PART.')\b[\w\s\'.,!?\-–]{0,25}'
                    .'(?:'.self::DEFERRED_TIME.')\b)~iu',
                $analyzable,
            ) === 1;
    }
}
