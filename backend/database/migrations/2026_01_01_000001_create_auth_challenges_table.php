<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Défis OTP à deux facteurs (inscription et connexion).
     * En démonstration le code est simulé (000000) et renvoyé dans AuthChallenge.
     */
    public function up(): void
    {
        Schema::create('auth_challenges', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('user_id')->constrained()->cascadeOnDelete();
            // Copie de l'e-mail au moment du défi : sert à masquer l'indice « a***@demo.test »
            $table->string('email');
            $table->string('code', 10);
            $table->unsignedTinyInteger('attempts_left')->default(5);
            $table->timestamp('expires_at');
            $table->timestamp('consumed_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('auth_challenges');
    }
};
