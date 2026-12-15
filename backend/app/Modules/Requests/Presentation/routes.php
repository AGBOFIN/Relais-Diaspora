<?php

use App\Modules\Requests\Presentation\Http\Controllers\CallController;
use App\Modules\Requests\Presentation\Http\Controllers\DeliveryCodeController;
use App\Modules\Requests\Presentation\Http\Controllers\MissionController;
use App\Modules\Requests\Presentation\Http\Controllers\MissionStepController;
use App\Modules\Requests\Presentation\Http\Controllers\OfferController;
use App\Modules\Requests\Presentation\Http\Controllers\RequestController;
use App\Modules\Requests\Presentation\Http\Controllers\ReviewController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Module Requests — routes /api/v1 (préfixe v1 posé dans routes/api.php)
|--------------------------------------------------------------------------
| Contrat : openapi.yaml (fichier à la racine, fait foi).
|
| {serviceRequest} est le nom du paramètre de route pour éviter la
| collision avec Illuminate\Http\Request dans les contrôleurs.
*/

Route::middleware('auth:sanctum')->group(function () {
    // Demandes : liste filtrée, publication (client), détail.
    Route::get('/requests', [RequestController::class, 'index']);
    Route::post('/requests', [RequestController::class, 'store']);
    Route::get('/requests/{serviceRequest}', [RequestController::class, 'show']);

    // Offres : lecture selon la visibilité de la demande ; proposition
    // réservée aux intervenants VALIDÉS (role + provider.validated).
    Route::get('/requests/{serviceRequest}/offers', [OfferController::class, 'index']);
    Route::post('/requests/{serviceRequest}/offers', [OfferController::class, 'store'])
        ->middleware(['role:provider', 'provider.validated']);

    // Choix d'une offre → mission « attribuée » (propriétaire, policy).
    Route::post('/requests/{serviceRequest}/choose-offer', [OfferController::class, 'choose']);

    // Missions : liste « mes missions » + détail (frise, preuves…).
    Route::get('/missions', [MissionController::class, 'index']);
    Route::get('/missions/{mission}', [MissionController::class, 'show']);

    // Cycle de vie : étapes + preuves (intervenant), code de remise,
    // appel audio (participants), avis (client). Droits par policy.
    Route::post('/missions/{mission}/steps', [MissionStepController::class, 'store']);
    Route::post('/missions/{mission}/proofs', [MissionStepController::class, 'storeProof']);
    Route::get('/missions/{mission}/proofs/{proof}', [MissionStepController::class, 'showProof']);
    Route::get('/missions/{mission}/delivery-code', [DeliveryCodeController::class, 'show']);
    Route::post('/missions/{mission}/delivery-code/verify', [DeliveryCodeController::class, 'verify']);
    Route::post('/missions/{mission}/call-token', [CallController::class, 'store']);
    Route::post('/missions/{mission}/review', [ReviewController::class, 'store']);
    // Annulation client (avant mise en route) et signalement (participants).
    Route::post('/missions/{mission}/cancel', [MissionController::class, 'cancel']);
    Route::post('/missions/{mission}/report', [MissionController::class, 'report']);
});
