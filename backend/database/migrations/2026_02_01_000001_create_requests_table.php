<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Demandes des clients : un seul moteur pour les 4 types
     * (course | service | maison | construction). Les champs propres au
     * type vivent dans `details` (JSON) ; les articles des courses ont leur
     * propre table `request_items` (source de vérité, fusionnée dans
     * `details.items` à la lecture).
     */
    public function up(): void
    {
        Schema::create('requests', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('client_id')->constrained('users')->cascadeOnDelete();
            // Type : course | service | maison | construction
            $table->string('type');
            $table->string('title', 150);
            $table->text('description')->nullable();
            // Budget plafond en entiers FCFA.
            $table->unsignedBigInteger('budget_cap_xof')->nullable();
            $table->string('location', 190)->nullable();
            $table->timestamp('deadline_at')->nullable();
            // Statut : published | attributed | in_progress | proof_deposited
            //          | on_the_way | delivered | confirmed | cancelled | disputed
            $table->string('status')->default('published');
            // Champs propres au type (category, period_*, milestones, flags…).
            $table->json('details')->nullable();
            $table->timestamps();

            $table->index(['status', 'type']);
            $table->index('client_id');
        });

        Schema::create('request_items', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('request_id')->constrained()->cascadeOnDelete();
            $table->string('label', 190);
            $table->unsignedInteger('quantity')->default(1);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('request_items');
        Schema::dropIfExists('requests');
    }
};
