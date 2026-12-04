<?php

use App\Modules\Identity\Presentation\Http\Controllers\AuthController;
use App\Modules\Identity\Presentation\Http\Controllers\ManagerProviderProfileController;
use App\Modules\Identity\Presentation\Http\Controllers\ProviderProfileController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Module Identity — routes /api/v1 (préfixe v1 posé dans routes/api.php)
|--------------------------------------------------------------------------
| Contrat : openapi.yaml (fichier à la racine, fait foi).
*/

// --- Authentification (publique) ---
Route::post('/auth/register', [AuthController::class, 'register']);
Route::post('/auth/login', [AuthController::class, 'login'])
    ->middleware('throttle:auth-login'); // 429 « Trop de tentatives »
Route::post('/auth/otp/verify', [AuthController::class, 'verifyOtp'])
    ->middleware('throttle:auth-otp-verify'); // 429 (IP + défi)
Route::post('/auth/otp/resend', [AuthController::class, 'resendOtp'])
    ->middleware('throttle:auth-otp-resend'); // 429 « Trop de renvois »

// --- Compte connecté (jeton Sanctum) ---
Route::middleware('auth:sanctum')->group(function () {
    Route::post('/auth/logout', [AuthController::class, 'logout']);
    Route::get('/auth/me', [AuthController::class, 'me']);

    // Profil intervenant : seul un compte « provider » peut le déclarer (403 sinon).
    Route::post('/providers/me/profile', [ProviderProfileController::class, 'store'])
        ->middleware('role:provider');
    Route::get('/providers/me', [ProviderProfileController::class, 'me']);
});

// --- Back-office : validation des intervenants (manager ou admin) ---
Route::middleware(['auth:sanctum', 'role:manager,admin'])->group(function () {
    Route::get('/manager/providers', [ManagerProviderProfileController::class, 'index']);
    Route::post('/manager/providers/{profile}/validate', [ManagerProviderProfileController::class, 'validate']);
});
