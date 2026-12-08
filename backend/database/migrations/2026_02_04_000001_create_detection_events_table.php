<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Journal des détections de contacts (section 04.A du cahier des
     * charges) : chaque texte saisi est normalisé puis passé au
     * pipeline ; on conserve le hash du brut (jamais le texte), la
     * forme normalisée, les règles touchées, le score et la décision.
     * Sert aussi au calcul de récidive (N détections / F jours).
     */
    public function up(): void
    {
        Schema::create('detection_events', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('user_id')->constrained()->cascadeOnDelete();
            $table->foreignUuid('mission_id')->nullable()->constrained()->nullOnDelete();
            // chat | request | offer | review | profile
            $table->string('source', 20);
            // SHA-256 du texte brut — le texte d'origine n'est JAMAIS stocké.
            $table->char('raw_hash', 64);
            // Texte normalisé (minuscules, sans accents, chiffres unifiés).
            $table->text('normalized');
            // Règles déclenchées : ["phone", "social", ...]
            $table->json('rule_hits');
            $table->unsignedSmallInteger('score')->default(0);
            // clean | masked | flagged
            $table->string('decision', 10);
            $table->timestamp('created_at')->useCurrent();

            // Fenêtre de récidive : détections récentes par utilisateur.
            $table->index(['user_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('detection_events');
    }
};
