<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Cycle de vie complet d'une mission : preuves photos, code de remise
     * à usage unique, avis client. `mission_steps.proof_id` relie une
     * étape à sa pièce jointe.
     */
    public function up(): void
    {
        Schema::create('proofs', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('mission_id')->constrained()->cascadeOnDelete();
            // Fichier sur le disque privé (jamais d'URL publique).
            $table->string('path');
            $table->string('mime', 100);
            $table->unsignedInteger('size');
            // Date EXIF d'origine de la photo (nullable si absente).
            $table->timestamp('taken_at')->nullable();
            $table->string('note')->nullable();
            $table->timestamps();
        });

        Schema::table('mission_steps', function (Blueprint $table) {
            $table->foreignUuid('proof_id')->nullable()
                ->after('note')->constrained('proofs')->nullOnDelete();
        });

        // Code de remise affiché au client, saisi par l'intervenant.
        Schema::create('delivery_codes', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('mission_id')->unique()->constrained()->cascadeOnDelete();
            $table->string('code', 12);
            $table->unsignedTinyInteger('attempts')->default(0);
            $table->timestamp('used_at')->nullable();
            $table->timestamp('expires_at');
            $table->timestamps();
        });

        Schema::create('reviews', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('mission_id')->constrained()->cascadeOnDelete();
            $table->foreignUuid('author_id')->constrained('users')->cascadeOnDelete();
            $table->unsignedTinyInteger('rating');
            $table->string('comment', 1000)->nullable();
            $table->timestamps();

            // Un seul avis par mission et par auteur.
            $table->unique(['mission_id', 'author_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('reviews');
        Schema::dropIfExists('delivery_codes');
        Schema::table('mission_steps', function (Blueprint $table) {
            $table->dropConstrainedForeignId('proof_id');
        });
        Schema::dropIfExists('proofs');
    }
};
