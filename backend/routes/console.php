<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// Purge quotidienne des comptes jamais vérifiés (OTP abandonné > 24 h).
Schedule::command('identity:prune-unverified-users')->daily();

// Litiges automatiques : paiement bloqué en attente_confirmation
// au-delà de payment.dispute_delay_hours (72 h par défaut).
Schedule::command('payments:open-expired-disputes')->hourly();
