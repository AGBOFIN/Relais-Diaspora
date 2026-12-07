<?php

use App\Modules\Messaging\Presentation\Http\Controllers\MessageController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Module Messaging — routes /api/v1/missions/{mission}/messages
|--------------------------------------------------------------------------
| Historique paginé (`before`) et envoi avec détection de contacts.
*/

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/missions/{mission}/messages', [MessageController::class, 'index']);
    Route::post('/missions/{mission}/messages', [MessageController::class, 'store'])
        ->middleware('throttle:chat');
});
