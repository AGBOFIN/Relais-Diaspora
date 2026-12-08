<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Profils intervenants (livreur, prestataire, gardien) déclarés par les providers
     * et validés par un responsable. La « pièce » est toujours fictive (image ≤ 5 Mo).
     */
    public function up(): void
    {
        Schema::create('provider_profiles', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('user_id')->unique()->constrained()->cascadeOnDelete();
            // Type d'intervenant : livreur | prestataire | gardien
            $table->string('kind');
            $table->string('city', 120)->nullable();
            $table->string('fictive_doc_path')->nullable();
            // Statut de validation : pending | validated | rejected
            $table->string('status')->default('pending');
            $table->uuid('validated_by')->nullable();
            $table->timestamp('validated_at')->nullable();
            $table->string('decision_motive', 500)->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('provider_profiles');
    }
};
