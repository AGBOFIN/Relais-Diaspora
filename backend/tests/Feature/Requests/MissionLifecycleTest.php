<?php

use App\Modules\Requests\Infrastructure\Models\Mission;
use Illuminate\Support\Facades\Storage;

/*
|--------------------------------------------------------------------------
| Cycle de vie mission : étapes, preuves, code de remise, appel, avis
|--------------------------------------------------------------------------
*/

test('POST /missions/{id}/steps : l\'intervenant déclare une étape (201) et la mission avance', function () {
    [$client, $clientToken, $provider, $providerToken, $mission] = demoMission($this);

    withToken($this, $providerToken)
        ->postJson("/api/v1/missions/{$mission->id}/steps", [
            'kind' => 'in_progress', 'note' => 'Je commence les courses',
        ])
        ->assertCreated()
        ->assertJsonPath('kind', 'in_progress')
        ->assertJsonPath('note', 'Je commence les courses');

    expect($mission->fresh()->status->value)->toBe('en_cours');

    // Le client ne peut PAS déclarer d'étape → 403.
    withToken($this, $clientToken)
        ->postJson("/api/v1/missions/{$mission->id}/steps", ['kind' => 'in_progress'])
        ->assertForbidden();

    // kind invalide → 422.
    withToken($this, $providerToken)
        ->postJson("/api/v1/missions/{$mission->id}/steps", ['kind' => 'published'])
        ->assertUnprocessable();
});

test('POST /missions/{id}/proofs : photo déposée (201), étape auto et statut avance', function () {
    Storage::fake('private');
    [$client, $clientToken, $provider, $providerToken, $mission] = demoMission($this);

    $response = withToken($this, $providerToken)
        ->post("/api/v1/missions/{$mission->id}/proofs", [
            'file' => fakeImage('ticket.jpg'),
            'note' => 'Ticket de caisse',
        ])
        ->assertCreated()
        ->assertJsonStructure(['id', 'url', 'mime', 'size', 'taken_at', 'note']);

    expect($response->json('note'))->toBe('Ticket de caisse');

    // Le fichier est sur le disque privé (pas de disque public).
    expect(Storage::disk('private')->allFiles())->not->toBeEmpty();

    // Étape proof_deposited créée + statut « preuve_deposee ».
    $mission->refresh();
    expect($mission->status->value)->toBe('preuve_deposee')
        ->and($mission->steps()->where('kind', 'proof_deposited')->exists())->toBeTrue();

    // Le détail expose la preuve dans steps ET dans proofs.
    $detail = withToken($this, $clientToken)
        ->getJson("/api/v1/missions/{$mission->id}")->assertOk();
    expect($detail->json('proofs'))->toHaveCount(1)
        ->and($detail->json('proofs.0.note'))->toBe('Ticket de caisse');

    // Un client ne peut pas déposer de preuve → 403.
    withToken($this, $clientToken)
        ->post("/api/v1/missions/{$mission->id}/proofs", ['file' => fakeImage()])
        ->assertForbidden();
});

test('code de remise : client consulte, intervenant saisit → mission livrée', function () {
    [$client, $clientToken, $provider, $providerToken, $mission] = demoMission($this);

    // Le provider ne peut pas lire le code → 403 ; le client oui.
    withToken($this, $providerToken)
        ->getJson("/api/v1/missions/{$mission->id}/delivery-code")
        ->assertForbidden();

    $code = withToken($this, $clientToken)
        ->getJson("/api/v1/missions/{$mission->id}/delivery-code")
        ->assertOk()
        ->json('code');
    expect($code)->toBeString()->toHaveLength(6);

    // Mauvais code → 422 avec attempts_left.
    withToken($this, $providerToken)
        ->postJson("/api/v1/missions/{$mission->id}/delivery-code/verify", ['code' => 'ZZZZZZ'])
        ->assertUnprocessable()
        ->assertJsonPath('attempts_left', 4);

    // Bon code → mission « livree » + étape delivered.
    withToken($this, $providerToken)
        ->postJson("/api/v1/missions/{$mission->id}/delivery-code/verify", ['code' => $code])
        ->assertOk()
        ->assertJsonPath('status', 'livree');

    expect($mission->fresh()->steps()->where('kind', 'delivered')->exists())->toBeTrue();

    // Le client ne peut pas saisir le code → 403.
    withToken($this, $clientToken)
        ->postJson("/api/v1/missions/{$mission->id}/delivery-code/verify", ['code' => $code])
        ->assertForbidden();
});

test('code de remise : 5 tentatives max puis blocage', function () {
    [$client, $clientToken, $provider, $providerToken, $mission] = demoMission($this);

    // Le client crée le code.
    withToken($this, $clientToken)
        ->getJson("/api/v1/missions/{$mission->id}/delivery-code")->assertOk();

    // 5 mauvais codes → attempts_left descend à 0.
    for ($i = 0; $i < 5; $i++) {
        withToken($this, $providerToken)
            ->postJson("/api/v1/missions/{$mission->id}/delivery-code/verify", ['code' => 'XXXXX0'])
            ->assertUnprocessable();
    }

    // 6e tentative → « Trop de tentatives ».
    withToken($this, $providerToken)
        ->postJson("/api/v1/missions/{$mission->id}/delivery-code/verify", ['code' => 'XXXXX0'])
        ->assertUnprocessable()
        ->assertJsonPath('message', 'Trop de tentatives. Contactez le support.');
});

test('POST /missions/{id}/call-token : participants seulement', function () {
    [$client, $clientToken, $provider, $providerToken, $mission] = demoMission($this);
    [$other, $otherToken] = makeUser(['email' => 'call@demo.test']);

    $response = withToken($this, $providerToken)
        ->postJson("/api/v1/missions/{$mission->id}/call-token")
        ->assertOk()
        ->assertJsonStructure(['token', 'url', 'room', 'identity', 'expires_at']);

    expect($response->json('identity'))->toBe('Kofi')
        ->and($response->json('room'))->toBe('mission-'.$mission->id);

    // Tiers → 403.
    withToken($this, $otherToken)
        ->postJson("/api/v1/missions/{$mission->id}/call-token")
        ->assertForbidden();
});

test('POST /missions/{id}/review : avis après clôture uniquement', function () {
    [$client, $clientToken, $provider, $providerToken, $mission] = demoMission($this);

    // Mission attribuée → 409.
    withToken($this, $clientToken)
        ->postJson("/api/v1/missions/{$mission->id}/review", ['rating' => 5])
        ->assertStatus(409);

    // Clôture la mission.
    $mission->forceFill(['status' => 'confirmee'])->save();

    // Le provider ne peut pas noter → 403.
    withToken($this, $providerToken)
        ->postJson("/api/v1/missions/{$mission->id}/review", ['rating' => 5])
        ->assertForbidden();

    // Avis valide → 201.
    withToken($this, $clientToken)
        ->postJson("/api/v1/missions/{$mission->id}/review", [
            'rating' => 5, 'comment' => 'Excellent travail',
        ])
        ->assertCreated()
        ->assertJsonPath('rating', 5);

    // Doublon → 409.
    withToken($this, $clientToken)
        ->postJson("/api/v1/missions/{$mission->id}/review", ['rating' => 4])
        ->assertStatus(409);

    // La moyenne du provider est mise à jour.
    expect((float) $provider->fresh()->rating_avg)->toBe(5.0);
});
