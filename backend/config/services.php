<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Resend, Postmark, AWS, and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

    // Serveur LiveKit pour les appels audio des missions (simulé tant
    // que les identifiants ne sont pas fournis).
    'livekit' => [
        'url' => env('LIVEKIT_URL', 'ws://localhost:7880'),
    ],

    // Simulateur de prestataire de paiement (PSP) : l'API appelle
    // POST {url}/charge à l'initiation, et le PSP renvoie un webhook
    // signé HMAC vers POST /api/v1/webhooks/psp.
    'psp' => [
        'url' => env('PSP_URL', 'http://psp-simulator:3000'),
        // Secret HMAC partagé avec le simulateur — JAMAIS commité.
        'webhook_secret' => env('PSP_WEBHOOK_SECRET'),
        // Scénario forcé (?scenario=) pour les démos : success|failure|delayed|replay.
        'scenario' => env('PSP_SCENARIO'),
    ],

];
