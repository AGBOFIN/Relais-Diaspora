<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Abonnements Web Push (endpoint + clés VAPID du navigateur).
     * `endpoint` est unique : un même navigateur ne s'enregistre qu'une fois.
     */
    public function up(): void
    {
        Schema::create('push_subscriptions', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('user_id')->constrained()->cascadeOnDelete();
            $table->string('endpoint', 500)->unique();
            // {p256dh, auth} fournis par PushManager.subscribe().
            $table->json('keys');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('push_subscriptions');
    }
};
