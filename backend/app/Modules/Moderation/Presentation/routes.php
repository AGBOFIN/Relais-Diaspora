<?php

use App\Modules\Moderation\Presentation\Http\Controllers\ManagerAlertController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Module Moderation — routes /api/v1
|--------------------------------------------------------------------------
| Back-office : alertes de détection de contacts pour les responsables.
*/

Route::middleware(['auth:sanctum', 'role:manager,admin'])->group(function () {
    Route::get('/manager/alerts', [ManagerAlertController::class, 'index']);
    Route::patch('/manager/alerts/{alert}', [ManagerAlertController::class, 'update']);
});
