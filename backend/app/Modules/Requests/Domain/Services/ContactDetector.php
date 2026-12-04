<?php

namespace App\Modules\Requests\Domain\Services;

/**
 * POINT D'EXTENSION — détection de coordonnées dans les textes saisis
 * (descriptions, notes d'offre, messages…).
 *
 * Le cahier des charges interdit l'échange de contacts d'autrui ; le
 * module Moderation (lot ultérieur) fournira l'implémentation réelle
 * (masquage + signalement). En attendant, `NoopContactDetector` laisse
 * tout passer : le contrat de l'interface est déjà consommé partout où
 * du texte utilisateur entre en base, pour ne pas avoir à revisiter
 * chaque action plus tard.
 */
interface ContactDetector
{
    /**
     * Inspecte un texte libre.
     *
     * @return string|null Avertissement à joindre à la réponse, ou null
     *                     si le texte est clean (comportement actuel).
     */
    public function inspect(string $text): ?string;
}
