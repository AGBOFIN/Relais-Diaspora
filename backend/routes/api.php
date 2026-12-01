<?php

use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function () {
    Route::get('/healthz', fn () => response()->json(['status' => 'ok']));
});
