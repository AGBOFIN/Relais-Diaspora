<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('alerts', function (Blueprint $table) {
            // Motif libre : signalement utilisateur (user_report) ou
            // contexte de détection. Nullable — les alertes automatiques
            // n'en ont pas besoin.
            $table->text('body')->nullable()->after('decision');
        });
    }

    public function down(): void
    {
        Schema::table('alerts', function (Blueprint $table) {
            $table->dropColumn('body');
        });
    }
};
