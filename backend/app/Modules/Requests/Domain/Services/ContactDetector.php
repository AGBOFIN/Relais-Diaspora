<?php

namespace App\Modules\Requests\Domain\Services;

use App\Modules\Identity\Infrastructure\Models\User;
use App\Modules\Requests\Infrastructure\Models\Mission;

/**
 * POINT D'EXTENSION — détection de coordonnées dans les textes saisis
 * (chat, descriptions, notes d'offre, avis, profil…).
 *
 * L'implémentation réelle vit dans le module Moderation
 * (`ScreenText` : pipeline normalisation → règles → score → décision,
 * journal `detection_events`, récidive, alertes). `$priorContext`
 * permet la détection de numéros fragmentés sur plusieurs messages.
 */
interface ContactDetector
{
    /**
     * @param  string  $source  origine du texte (chat|request|offer|review|profile)
     * @param  string|null  $priorContext  fenêtre de messages récents
     *                                     du même expéditeur (fragmentation).
     */
    public function inspect(
        User $user,
        ?Mission $mission,
        string $text,
        string $source = 'text',
        ?string $priorContext = null,
    ): ContactDetection;
}
