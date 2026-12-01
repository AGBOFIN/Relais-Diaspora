<?php

use Illuminate\Support\Facades\Route;

Route::get('/', fn () => response()->json(['name' => 'Relais Diaspora API', 'docs' => '/api/v1']));
