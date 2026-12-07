<?php

namespace App\Modules\Moderation\Domain\Detection;

use Illuminate\Support\Str;

/**
 * Normalisation d'un texte libre avant analyse (section 04.A).
 *
 * Étapes : minuscules → suppression des accents → chiffres déguisés
 * (O→0, l/I→1 entre chiffres) → mots-nombres français et anglais →
 * « arobase »→@, « point »→. → espacement compacté.
 *
 * Le résultat sert à faire correspondre les règles aux variantes
 * usuelles (« watsap », « neuf zéro un deux », « gmail arobase com »).
 */
final class Normalizer
{
    /**
     * Mots-nombres unitaires français → valeur (pour les formes
     * composées : « trente-quatre » = 30 + 4).
     */
    private const UNITS = [
        'un' => 1, 'une' => 1, 'deux' => 2, 'trois' => 3, 'quatre' => 4,
        'cinq' => 5, 'six' => 6, 'sept' => 7, 'huit' => 8, 'neuf' => 9,
    ];

    /** Ados 11-16 (« dix » est traité à part : « dix-neuf » = 19). */
    private const TEENS = [
        'onze' => 11, 'douze' => 12, 'treize' => 13, 'quatorze' => 14,
        'quinze' => 15, 'seize' => 16,
    ];

    /** Dizaines « simples » (20-90), y compris variantes belges. */
    private const TENS = [
        'vingt' => 20, 'trente' => 30, 'quarante' => 40, 'cinquante' => 50,
        'soixante' => 60, 'septante' => 70, 'nonante' => 90,
    ];

    /** Mots-nombres → chiffres (français + anglais, incluant « oh »). */
    private const NUMBER_WORDS = [
        'zero' => '0', 'zéro' => '0', 'oh' => '0',
        'un' => '1', 'une' => '1', 'one' => '1',
        'deux' => '2', 'two' => '2',
        'trois' => '3', 'three' => '3',
        'quatre' => '4', 'four' => '4',
        'cinq' => '5', 'five' => '5',
        'six' => '6',
        'sept' => '7', 'seven' => '7',
        'huit' => '8', 'eight' => '8',
        'neuf' => '9', 'nine' => '9',
        'dix' => '10', 'onze' => '11', 'douze' => '12', 'treize' => '13',
        'quatorze' => '14', 'quinze' => '15', 'seize' => '16',
        'vingt' => '20', 'trente' => '30', 'quarante' => '40',
        'cinquante' => '50', 'soixante' => '60', 'septante' => '70',
        'nonante' => '90',
    ];

    /**
     * Forme normalisée du texte (lisible, utilisée pour le journal).
     */
    public static function normalize(string $raw): string
    {
        // Minuscules + suppression des accents (é→e, è→e…).
        $text = Str::ascii(mb_strtolower(trim($raw)));

        // Formes composées françaises (« trente-quatre », « quatre-vingt-dix »,
        // « soixante et onze », « septante-deux »…) → leur valeur en chiffres.
        // Doit précer le remplacement mot à mot, sinon « quatre » deviendrait
        // « 4 » avant que « quatre-vingt » ne soit reconnu.
        $text = self::convertCompoundNumbers($text);

        // Mots-nombres isolés → chiffres (« neuf zéro un deux » → « 9012 »).
        $text = preg_replace_callback(
            '/\b('.implode('|', array_map(
                fn (string $w) => preg_quote($w, '/'),
                array_keys(self::NUMBER_WORDS),
            )).')\b/u',
            fn (array $m) => self::NUMBER_WORDS[$m[1]],
            $text,
        ) ?? $text;

        // « arobase » → @ (le @ suffit, les espaces autour sont tolérés
        // par les règles e-mail).
        $text = preg_replace('/\barobase\b/u', '@', $text) ?? $text;

        // « point » entre deux mots → . (« gmail point com » → gmail.com).
        // Restreint aux contextes mot-point-mot pour ne pas casser
        // « à ce point », « bon point »… (un seul côté lettre = ignoré).
        $text = preg_replace('/(\w)\s+point\s+(\w)/u', '$1.$2', $text) ?? $text;

        // Espaces compactés ; la ponctuation utile aux règles est gardée.
        return (string) preg_replace('/\s+/u', ' ', $text);
    }

    /**
     * Texte « analysable » : forme normalisée où les spans protégés
     * (prix, dates, n° de commande, quantités) sont blanchis et où les
     * séparateurs entre chiffres sont supprimés (« 90 12 34 56 » →
     * « 90123456 »). C'est sur CETTE forme que les règles s'appliquent.
     */
    public static function analyzable(string $normalized): string
    {
        $text = $normalized;

        // 0) Chiffres-lettrés : O→0, l/I→1 quand la lettre est encadrée
        //    de chiffres ou de séparateurs de chiffres (« 9O.12.3l.45 »).
        //    Le contexte large évite de toucher aux mots (« l'été »,
        //    « i am » produit un « 1 » isolé, sans effet).
        $ctx = '[\d\s.,;:\-_/()]';
        $text = preg_replace('~(?<='.$ctx.')[Oo](?='.$ctx.')~', '0', $text) ?? $text;
        $text = preg_replace('~(?<='.$ctx.')[LlIi](?='.$ctx.')~', '1', $text) ?? $text;

        // 1) Blanchir les spans protégés (garde-fous métier).
        foreach (self::protectedPatterns() as $pattern) {
            $text = preg_replace($pattern, ' ', $text) ?? $text;
        }

        // 2) Coller les chiffres séparés par espaces/ponctuation courante
        //    (« +228 90 12 34 56 », « 9,0,1,2 » → « +22890123456 »).
        //    Itératif car un séparateur peut en cacher un autre.
        for ($i = 0; $i < 4; $i++) {
            $next = preg_replace('~(\d)[\s.,;:\-_/()]+(?=\d)~', '$1', $text) ?? $text;
            if ($next === $text) {
                break;
            }
            $text = $next;
        }

        return (string) preg_replace('/\s+/u', ' ', trim($text));
    }

    /**
     * Convertit les nombres composés français (0-99) en leur valeur
     * décimale : « quatre-vingt-dix-neuf » → « 99 », « vingt et un » →
     * « 21 », « soixante-dix » → « 70 », « septante-deux » → « 72 ».
     * Traits d'union, espaces et « et » sont acceptés comme séparateurs.
     *
     * « cent » et « mille » ne sont VOLONTAIREMENT pas convertis : ils
     * multiplient la valeur et rendraient des prix en lettres
     * (« quatre-vingt-dix mille francs ») impossibles à distinguer
     * d'un numéro. Leur présence casse la suite de chiffres, ce qui
     * protège naturellement les montants.
     */
    private static function convertCompoundNumbers(string $text): string
    {
        $unit = '(?:un|une|deux|trois|quatre|cinq|six|sept|huit|neuf)';
        $teen = '(?:onze|douze|treize|quatorze|quinze|seize)';

        // 1) « quatre-vingt(s) » = 80, « …-dix » = 90, « …-dix-neuf » = 99.
        //    Doit passer en premier : « vingt » seul vaudrait 20.
        $text = preg_replace_callback(
            '~\bquatre[\s-]+vingts?\b(?:[\s-]+(dix)\b(?:[\s-]+('.$unit.')\b)?)?~u',
            fn (array $m) => (string) (80
                + (($m[1] ?? '') === 'dix' ? 10 : 0)
                + (($m[2] ?? '') !== '' ? (self::UNITS[$m[2]] ?? 0) : 0)),
            $text,
        ) ?? $text;

        // 2) « soixante » : 60, « soixante et onze » = 71,
        //    « soixante-dix(-neuf) » = 70-79, « soixante-deux » = 62.
        $text = preg_replace_callback(
            '~\bsoixante\b(?:[\s-]+et[\s-]+('.$teen.'|'.$unit.')\b'
                .'|[\s-]+(dix)\b(?:[\s-]+('.$unit.')\b)?'
                .'|[\s-]+('.$unit.')\b)?~u',
            function (array $m): string {
                $v = 60;
                $et = $m[1] ?? '';
                if ($et !== '') {
                    $v += self::UNITS[$et] ?? self::TEENS[$et] ?? 0;
                } elseif (($m[2] ?? '') === 'dix') {
                    $v += 10 + (($m[3] ?? '') !== '' ? (self::UNITS[$m[3]] ?? 0) : 0);
                } elseif (($m[4] ?? '') !== '') {
                    $v += self::UNITS[$m[4]] ?? 0;
                }

                return (string) $v;
            },
            $text,
        ) ?? $text;

        // 3) « dix-neuf » = 19, « dix-huit » = 18. Après « soixante »
        //    pour ne pas casser « soixante-dix-neuf » (= 79).
        $text = preg_replace_callback(
            '~\bdix(?:[\s-]+('.$unit.')\b)?~u',
            fn (array $m) => (string) (10 + (($m[1] ?? '') !== '' ? (self::UNITS[$m[1]] ?? 0) : 0)),
            $text,
        ) ?? $text;

        // 4) Dizaines + unité (« trente-quatre », « vingt et un ») et
        //    variantes belges (« septante-deux », « nonante-cinq »).
        $text = preg_replace_callback(
            '~\b(vingt|trente|quarante|cinquante|septante|nonante)\b'
                .'(?:[\s-]+et[\s-]+('.$unit.')\b|[\s-]+('.$unit.')\b)?~u',
            fn (array $m) => (string) (self::TENS[$m[1]]
                + (($m[2] ?? '') !== '' ? (self::UNITS[$m[2]] ?? 0) : 0)
                + (($m[3] ?? '') !== '' ? (self::UNITS[$m[3]] ?? 0) : 0)),
            $text,
        ) ?? $text;

        return $text;
    }

    /**
     * Motifs « à ne jamais bloquer » : prix, dates, références de
     * commande/facture, quantités avec unité. Chaque span matché est
     * remplacé par des espaces avant l'analyse.
     *
     * @return list<string>
     */
    private static function protectedPatterns(): array
    {
        return [
            // Prix : « 15 000 FCFA », « 15000f », « XOF 20000 », « 2500 francs ».
            '/\b\d[\d\s.,]*\s*(?:fcfa|xof|cfa|francs?)\b/u',
            '/\b(?:fcfa|xof|cfa|francs?)\s*\d[\d\s.,]*/u',
            '/\b\d{4,}[\d\s.,]*\s*f\b/u',
            // Dates : ISO, jj/mm/aaaa, jj/mm, « 12 mai 2026 ». Les
            // composantes sont structurellement valides (jour ≤ 31,
            // mois ≤ 12) pour ne PAS confondre un numéro de téléphone
            // à tirets (« +228-90-12-34-56 ») avec une date.
            '/\b\d{4}[-\/.](?:0?[1-9]|1[0-2])[-\/.](?:0?[1-9]|[12]\d|3[01])\b/u',
            '/\b(?:0?[1-9]|[12]\d|3[01])[-\/.](?:0?[1-9]|1[0-2])'
                .'(?:[-\/. ]\d{2,4})?\b/u',
            '/\b(?:0?[1-9]|[12]\d|3[01])\s+(?:janvier|fevrier|mars|avril|mai|juin|juillet|aout|'
                .'septembre|octobre|novembre|decembre|january|february|march|'
                .'april|may|june|july|august|september|october|november|december)'
                .'\s+\d{4}\b/u',
            // Références : commande, facture, suivi, billet, ticket,
            // dossier, contrat… Suivi de 1 à 3 tokens (« facture n°
            // FA-2026-0042 »). `num`/`numero` exclus : « numéro de
            // téléphone » est justement une coordonnée à détecter.
            '/\b(?:cmd|commande|order|facture|invoice|ref|reference|'
                .'tracking|suivi|recu|receipt|billet|ticket|dossier|'
                .'contrat|colis|abonnement|parcelle)\b'
                .'(?:[\s:#.\-°]*[a-z0-9][a-z0-9\-\/.%]*){1,3}/u',
            // Quantités avec unité : « 2 sacs », « 500 g », « 3 kg ».
            '/\b\d+\s*(?:kg|kilos?|g|grammes?|l|litres?|ml|cl|m2?|cm|mm|km|'
                .'pieces?|pcs?|sacs?|boites?|cartons?|caisse?s?|unites?|x|×)\b/u',
        ];
    }
}
