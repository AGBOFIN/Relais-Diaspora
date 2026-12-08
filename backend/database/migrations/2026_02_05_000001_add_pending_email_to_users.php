<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Gestion du profil : changement d'e-mail en deux temps.
     *
     * `pending_email` retient la nouvelle adresse demandée par PATCH /auth/me ;
     * elle n'est appliquée à `email` qu'après vérification OTP réussie
     * (VerifyAuthChallenge). L'ancienne adresse reste utilisable d'ici là.
     */
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('pending_email')->nullable()->after('email');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn('pending_email');
        });
    }
};
