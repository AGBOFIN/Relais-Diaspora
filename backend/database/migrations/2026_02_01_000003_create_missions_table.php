<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Missions : créées quand le client choisit une offre. Une mission par
     * demande (request_id unique). `mission_steps` trace la frise
     * (publiée, attribuée, en cours…) — les preuves arrivent au lot suivant.
     */
    public function up(): void
    {
        Schema::create('missions', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('request_id')->unique()->constrained()->cascadeOnDelete();
            $table->foreignUuid('client_id')->constrained('users')->cascadeOnDelete();
            $table->foreignUuid('provider_id')->constrained('users')->cascadeOnDelete();
            $table->foreignUuid('offer_id')->constrained()->cascadeOnDelete();
            // Statut : attribuee | en_cours | preuve_deposee | en_route
            //          | livree | confirmee | annulee | litige
            $table->string('status')->default('attribuee');
            $table->string('title', 150);
            // Type de la demande d'origine (course | service | maison | construction).
            $table->string('type');
            $table->unsignedBigInteger('price_xof');
            $table->timestamps();
        });

        Schema::create('mission_steps', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('mission_id')->constrained()->cascadeOnDelete();
            // Étape : published | attributed | in_progress | proof_deposited
            //         | on_the_way | delivered | confirmed | cancelled | disputed
            $table->string('kind');
            $table->string('note')->nullable();
            $table->timestamp('created_at')->useCurrent();

            $table->index(['mission_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('mission_steps');
        Schema::dropIfExists('missions');
    }
};
