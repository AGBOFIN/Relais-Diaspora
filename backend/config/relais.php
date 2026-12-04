<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Paramètres métier du projet « Relais Diaspora »
    |--------------------------------------------------------------------------
    |
    | OTP simulé pour la démonstration : aucun SMS/e-mail réel n'est envoyé.
    | Le code est fixe et affiché dans AuthChallenge.simulated_code.
    |
    */

    'otp' => [
        // Code de vérification utilisé en démonstration (contrat : 000000).
        'code' => env('OTP_SIMULATED_CODE', '000000'),
        // Durée de vie d'un défi OTP en secondes (contrat : expires_in 600).
        'ttl_seconds' => 600,
        // Nombre de codes faux tolérés avant blocage du défi (contrat : 422).
        'max_attempts' => 5,
    ],

];
