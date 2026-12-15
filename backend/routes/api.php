<?php

use Illuminate\Support\Facades\Broadcast;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function () {
    // Sonde de santé utilisée par les healthchecks Docker.
    Route::get('/healthz', fn () => response()->json(['status' => 'ok']));

    // Auth des canaux privés Reverb (Bearer sanctum) — utilisée par Echo.
    Broadcast::routes(['middleware' => ['auth:sanctum']]);

    // Module Identity : /auth/*, /providers/me/*, /manager/providers/*
    require app_path('Modules/Identity/Presentation/routes.php');

    // Module Requests : /requests*, /missions* (demandes, offres, missions)
    require app_path('Modules/Requests/Presentation/routes.php');

    // Module Messaging : /missions/{id}/messages
    require app_path('Modules/Messaging/Presentation/routes.php');

    // Module Payment : /payments*, /manager/disputes*
    require app_path('Modules/Payment/Presentation/routes.php');

    // Module Moderation : /manager/alerts
    require app_path('Modules/Moderation/Presentation/routes.php');
});
