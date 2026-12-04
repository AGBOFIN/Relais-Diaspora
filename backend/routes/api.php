<?php

use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function () {
    // Sonde de santé utilisée par les healthchecks Docker.
    Route::get('/healthz', fn () => response()->json(['status' => 'ok']));

    // Module Identity : /auth/*, /providers/me/*, /manager/providers/*
    require app_path('Modules/Identity/Presentation/routes.php');

    // Module Requests : /requests*, /missions* (demandes, offres, missions)
    require app_path('Modules/Requests/Presentation/routes.php');
});
