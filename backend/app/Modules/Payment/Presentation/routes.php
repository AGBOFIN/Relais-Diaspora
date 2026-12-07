<?php

use App\Modules\Payment\Presentation\Http\Controllers\ManagerDisputeController;
use App\Modules\Payment\Presentation\Http\Controllers\PaymentController;
use App\Modules\Payment\Presentation\Http\Controllers\PspWebhookController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Module Payment — routes /api/v1 (paiement simulé / séquestre)
|--------------------------------------------------------------------------
| POST /payments exige l'en-tête Idempotency-Key (contrat).
| POST /webhooks/psp est PUBLIC : authentification par signature HMAC
| + horodatage (pas de Sanctum — appelé par le simulateur PSP).
*/

Route::post('/webhooks/psp', [PspWebhookController::class, 'store'])
    ->middleware('throttle:payment-webhook'); // anti-flood sur endpoint public

Route::middleware('auth:sanctum')->group(function () {
    Route::post('/payments', [PaymentController::class, 'store'])
        ->middleware('throttle:payment');
    Route::get('/payments', [PaymentController::class, 'show']);
    Route::post('/payments/{payment}/confirm', [PaymentController::class, 'confirm'])
        ->middleware('throttle:payment');
    Route::post('/payments/{payment}/dispute', [PaymentController::class, 'dispute'])
        ->middleware('throttle:payment');
    Route::get('/payments/{payment}/receipt', [PaymentController::class, 'receipt']);

    // Back-office : litiges en attente + décision du responsable.
    Route::middleware('role:manager,admin')->group(function () {
        Route::get('/manager/disputes', [ManagerDisputeController::class, 'index']);
        Route::post('/manager/disputes/{dispute}/resolve', [ManagerDisputeController::class, 'resolve']);
    });
});
