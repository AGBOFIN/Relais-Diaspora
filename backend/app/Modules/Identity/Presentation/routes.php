<?php

use App\Modules\Identity\Presentation\Http\Controllers\AuthController;
use App\Modules\Identity\Presentation\Http\Controllers\AvatarController;
use App\Modules\Identity\Presentation\Http\Controllers\ManagerProviderProfileController;
use App\Modules\Identity\Presentation\Http\Controllers\ManagerSupervisionController;
use App\Modules\Identity\Presentation\Http\Controllers\ManagerUserController;
use App\Modules\Identity\Presentation\Http\Controllers\NotificationController;
use App\Modules\Identity\Presentation\Http\Controllers\ProviderProfileController;
use App\Modules\Identity\Presentation\Http\Controllers\PushSubscriptionController;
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

    // Gestion du profil (tous rôles) — limitation de débit anti-abus.
    Route::patch('/auth/me', [AuthController::class, 'updateMe'])
        ->middleware('throttle:profile');
    // Suppression de compte : anonymisation définitive (loi 2019-014).
    Route::delete('/auth/me', [AuthController::class, 'destroy'])
        ->middleware('throttle:profile');
    Route::post('/auth/me/avatar', [AuthController::class, 'uploadAvatar'])
        ->middleware('throttle:profile');
    Route::delete('/auth/me/avatar', [AuthController::class, 'deleteAvatar'])
        ->middleware('throttle:profile');

    // Photo de profil : URL signée temporaire uniquement (avatar_url des
    // ressources User). Signature expirée → 403 ; étranger → 403.
    Route::get('/users/{user}/avatar', [AvatarController::class, 'show'])
        ->middleware(['signed'])
        ->name('users.avatar');

    // Profil intervenant : seul un compte « provider » peut le déclarer (403 sinon).
    Route::post('/providers/me/profile', [ProviderProfileController::class, 'store'])
        ->middleware('role:provider');
    Route::get('/providers/me', [ProviderProfileController::class, 'me']);

    // Abonnement Web Push (endpoint + clés navigateur).
    Route::post('/push/subscriptions', [PushSubscriptionController::class, 'store']);

    // Notifications personnellement adressées (cloche + badge).
    Route::get('/notifications', [NotificationController::class, 'index']);
    Route::post('/notifications/read-all', [NotificationController::class, 'markAllRead']);
    Route::post('/notifications/{notification}/read', [NotificationController::class, 'markRead']);
});

// --- Back-office : validation des intervenants + supervision (manager ou admin) ---
Route::middleware(['auth:sanctum', 'role:manager,admin'])->group(function () {
    Route::get('/manager/providers', [ManagerProviderProfileController::class, 'index']);
    Route::post('/manager/providers/{profile}/validate', [ManagerProviderProfileController::class, 'validate']);
    Route::get('/manager/supervision', [ManagerSupervisionController::class, 'index']);
});

// --- Back-office : gestion des rôles (administrateur uniquement) ---
Route::middleware(['auth:sanctum', 'role:admin'])->group(function () {
    Route::get('/manager/users', [ManagerUserController::class, 'index']);
    Route::patch('/manager/users/{user}/status', [ManagerUserController::class, 'updateStatus']);
});
