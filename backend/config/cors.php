<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Origines autorisées (CORS)
    |--------------------------------------------------------------------------
    |
    | L'API ne répond qu'au frontend de développement, dont l'origine est
    | donnée par FRONTEND_URL (voir .env.example). Le jeton Sanctum circule
    | en en-tête Authorization : pas besoin des credentials de session.
    |
    */

    'paths' => ['api/*'],

    'allowed_methods' => ['*'],

    'allowed_origins' => array_values(array_filter(array_map(
        'trim',
        explode(',', (string) env('FRONTEND_URL', 'http://localhost:8080')),
    ))),

    'allowed_origins_patterns' => [],

    'allowed_headers' => ['*'],

    'exposed_headers' => [],

    'max_age' => 0,

    'supports_credentials' => false,

];
