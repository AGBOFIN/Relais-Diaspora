<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Paiement simulé (séquestre) : machine à états `state`, `timeline`
     * JSON historise les transitions pour l'audit. `confirm_otp` (renommé
     * `remise_otp` au LOT 4A) est le code de confirmation client —
     * il n'est JAMAIS exposé par l'API.
     */
    public function up(): void
    {
        Schema::create('payments', function (Blueprint $table) {
            $table->uuid('id')->primary();
            // Un seul paiement par mission.
            $table->foreignUuid('mission_id')->unique()->constrained()->cascadeOnDelete();
            $table->unsignedBigInteger('amount_xof');
            // initie | attente_fonds | sequestre | verse | attente_confirmation
            // | cloture | litige | echec | rembourse
            $table->string('state')->default('initie');
            $table->string('reference', 40)->nullable();
            // Clé d'idempotence du POST /payments (rejeu réseau → même paiement).
            $table->string('idempotency_key', 64)->nullable()->unique();
            $table->string('confirm_otp', 6);
            // Frise des états : [{state, at}, …]
            $table->json('timeline')->nullable();
            $table->timestamps();
        });

        Schema::create('disputes', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('payment_id')->constrained()->cascadeOnDelete();
            $table->foreignUuid('mission_id')->constrained()->cascadeOnDelete();
            $table->unsignedBigInteger('amount_xof');
            $table->string('reason', 1000);
            $table->foreignUuid('opened_by')->constrained('users')->cascadeOnDelete();
            // open | resolved
            $table->string('state')->default('open');
            // Décision du responsable : pay (versement) | refund (remboursement)
            $table->string('decision', 10)->nullable();
            $table->string('motive', 1000)->nullable();
            $table->foreignUuid('resolved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('resolved_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('disputes');
        Schema::dropIfExists('payments');
    }
};
