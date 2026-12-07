<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Messages de mission (texte uniquement, contacts masqués) et
     * alertes de modération générées par la détection de coordonnées.
     */
    public function up(): void
    {
        Schema::create('messages', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('mission_id')->constrained()->cascadeOnDelete();
            $table->foreignUuid('sender_id')->constrained('users')->cascadeOnDelete();
            // Corps nettoyé : si masqué, contient l'avertissement, pas le texte.
            $table->text('body');
            $table->boolean('masked')->default(false);
            // Pas d'updated_at : un message ne se modifie jamais.
            $table->timestamp('created_at')->useCurrent();

            $table->index(['mission_id', 'created_at']);
        });

        Schema::create('alerts', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('user_id')->constrained()->cascadeOnDelete();
            $table->foreignUuid('mission_id')->nullable()->constrained()->nullOnDelete();
            // masked_message | blocked_message | repeated_detection
            $table->string('kind');
            $table->unsignedTinyInteger('score')->default(0);
            $table->string('decision', 20);
            // open | handled
            $table->string('status')->default('open');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('alerts');
        Schema::dropIfExists('messages');
    }
};
