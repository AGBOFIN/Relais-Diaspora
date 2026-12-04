<?php

use App\Modules\Identity\Domain\Enums\ProviderProfileStatus;
use App\Modules\Identity\Infrastructure\Models\ProviderProfile;
use App\Modules\Identity\Infrastructure\Models\User;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| LOT 1 corrections — purge des comptes non vérifiés + provider.validated
|--------------------------------------------------------------------------
|
| La route de test simule une route « métier » des lots suivants :
| elle exige un intervenant au profil validé.
*/

beforeEach(function () {
    Route::middleware(['auth:sanctum', 'provider.validated'])
        ->get('/api/v1/__test/provider-only', fn () => response()->json(['ok' => true]));
});

test('la commande planifiée supprime les comptes non vérifiés de plus de 24 h', function () {
    $oldUnverified = User::factory()->create([
        'email_verified_at' => null,
        'created_at' => now()->subHours(25),
    ]);
    $recentUnverified = User::factory()->create([
        'email' => 'recent@demo.test',
        'email_verified_at' => null,
        'created_at' => now()->subHours(2),
    ]);
    $oldVerified = User::factory()->create([
        'email' => 'verifie@demo.test',
        'created_at' => now()->subDays(3), // email_verified_at = now() par défaut
    ]);

    $this->artisan('identity:prune-unverified-users')->assertSuccessful();

    expect(User::find($oldUnverified->id))->toBeNull()
        ->and(User::find($recentUnverified->id))->not->toBeNull()
        ->and(User::find($oldVerified->id))->not->toBeNull();
});

test('un provider au profil non validé est refusé sur les routes métier (403)', function () {
    // Provider pending : compte provider mais profil pas encore validé.
    $provider = User::factory()->provider()->create();
    ProviderProfile::create([
        'user_id' => $provider->id,
        'kind' => 'livreur',
        'status' => ProviderProfileStatus::Pending,
    ]);

    // Client : non concerné par la règle, doit passer.
    $client = User::factory()->create();

    // Provider validé : passe.
    $validated = User::factory()->provider()->create();
    ProviderProfile::create([
        'user_id' => $validated->id,
        'kind' => 'livreur',
        'status' => ProviderProfileStatus::Validated,
    ]);

    // Provider sans aucun profil : refusé aussi.
    $noProfile = User::factory()->provider()->create();

    $hit = fn (User $u) => withToken($this, $u->createToken('test')->plainTextToken)
        ->getJson('/api/v1/__test/provider-only');

    $hit($provider)->assertForbidden()
        ->assertJsonPath('message', 'Votre profil intervenant doit être validé par un responsable.');
    $hit($noProfile)->assertForbidden();
    $hit($client)->assertOk();
    $hit($validated)->assertOk();
});
