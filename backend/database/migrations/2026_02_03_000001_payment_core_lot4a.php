<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * LOT 4A — cœur du paiement simulé :
     * - `settings` : paramètres réglables (seuils de litige, récidive) ;
     * - `webhook_events` : idempotence des webhooks PSP (event_id unique) ;
     * - `ledger_entries` : journal comptable en AJOUT SEUL (trigger
     *   PostgreSQL interdisant UPDATE et DELETE) ;
     * - `payments` : deux OTP distincts (remise client / réception
     *   intervenant) et leurs horodatages de confirmation.
     */
    public function up(): void
    {
        // Paramètres applicatifs (clé/valeur), semés avec les défauts CDC.
        Schema::create('settings', function (Blueprint $table) {
            $table->string('key')->primary();
            $table->text('value');
            $table->timestamps();
        });

        DB::table('settings')->insert([
            ['key' => 'payment.dispute_delay_hours', 'value' => '72', 'created_at' => now(), 'updated_at' => now()],
            ['key' => 'detection.recidive_threshold', 'value' => '3', 'created_at' => now(), 'updated_at' => now()],
            ['key' => 'detection.recidive_window_days', 'value' => '7', 'created_at' => now(), 'updated_at' => now()],
        ]);

        // Journal des webhooks reçus : un event_id ne produit qu'un effet.
        Schema::create('webhook_events', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('event_id', 80)->unique();
            $table->string('signature', 128)->nullable();
            $table->json('payload')->nullable();
            $table->timestamp('received_at')->useCurrent();
            $table->timestamp('processed_at')->nullable();
        });

        // Grand livre : chaque mouvement d'argent y laisse une trace
        // définitive. Le trigger ci-dessous interdit UPDATE et DELETE.
        Schema::create('ledger_entries', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('payment_id')->constrained()->cascadeOnDelete();
            // sequestre | versement | cloture | remboursement
            $table->string('kind', 30);
            $table->unsignedBigInteger('amount_xof'); // entier FCFA, jamais de float
            $table->timestamp('created_at')->useCurrent();

            $table->index(['payment_id', 'created_at']);
        });

        // Trigger d'immutabilité : PostgreSQL uniquement (sqlite, utilisé
        // par la CI, n'a pas de triggers PL/pgSQL — le test associé est
        // alors ignoré).
        if (DB::getDriverName() === 'pgsql') {
            DB::unprepared(<<<'SQL'
                CREATE OR REPLACE FUNCTION ledger_immutable() RETURNS trigger AS $$
                BEGIN
                    RAISE EXCEPTION 'ledger_entries is append-only';
                END;
                $$ LANGUAGE plpgsql;

                CREATE TRIGGER ledger_no_change
                    BEFORE UPDATE OR DELETE ON ledger_entries
                    FOR EACH ROW EXECUTE FUNCTION ledger_immutable();
            SQL);
        }

        // Deux OTP distincts : remise (client) et réception (intervenant),
        // avec l'horodatage de chaque confirmation.
        Schema::table('payments', function (Blueprint $table) {
            $table->renameColumn('confirm_otp', 'remise_otp');
            $table->string('reception_otp', 6)->nullable()->after('remise_otp');
            $table->timestamp('remise_confirmed_at')->nullable()->after('reception_otp');
            $table->timestamp('reception_confirmed_at')->nullable()->after('remise_confirmed_at');
        });

        // Paiements existants : l'OTP de réception reprend la valeur de
        // l'ancien OTP unique (comportement identique pour la démo).
        DB::table('payments')
            ->whereNull('reception_otp')
            ->update(['reception_otp' => DB::raw('remise_otp')]);
    }

    public function down(): void
    {
        Schema::table('payments', function (Blueprint $table) {
            $table->dropColumn([
                'reception_otp', 'remise_confirmed_at', 'reception_confirmed_at',
            ]);
            $table->renameColumn('remise_otp', 'confirm_otp');
        });

        if (DB::getDriverName() === 'pgsql') {
            DB::unprepared(<<<'SQL'
                DROP TRIGGER IF EXISTS ledger_no_change ON ledger_entries;
                DROP FUNCTION IF EXISTS ledger_immutable();
            SQL);
        }

        Schema::dropIfExists('ledger_entries');
        Schema::dropIfExists('webhook_events');
        Schema::dropIfExists('settings');
    }
};
