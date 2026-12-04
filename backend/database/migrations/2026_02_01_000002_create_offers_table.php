<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Offres des intervenants sur une demande. Contrainte d'unicité :
     * une seule offre par intervenant et par demande (request_id,
     * provider_id).
     */
    public function up(): void
    {
        Schema::create('offers', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('request_id')->constrained()->cascadeOnDelete();
            $table->foreignUuid('provider_id')->constrained('users')->cascadeOnDelete();
            $table->unsignedBigInteger('price_xof');
            $table->unsignedSmallInteger('delay_hours');
            $table->text('note')->nullable();
            // Statut : proposed | chosen | rejected | withdrawn
            $table->string('status')->default('proposed');
            $table->timestamps();

            $table->unique(['request_id', 'provider_id']);
            $table->index('provider_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('offers');
    }
};
