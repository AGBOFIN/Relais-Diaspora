<?php

use App\Modules\Identity\Domain\Enums\ProviderProfileStatus;
use App\Modules\Identity\Infrastructure\Models\ProviderProfile;
use App\Modules\Identity\Infrastructure\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

// PNG 1×1 valide (base64) — évite l'extension GD, absente de l'image Docker.
const TINY_PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

function fakeImage(string $name = 'piece.png'): UploadedFile
{
    return UploadedFile::fake()->createWithContent($name, base64_decode(TINY_PNG));
}

beforeEach(fn () => Storage::fake('private'));

/*
|--------------------------------------------------------------------------
| POST /providers/me/profile + GET /providers/me
|--------------------------------------------------------------------------
*/

test('un utilisateur authentifié peut déclarer un profil intervenant', function () {
    [$user] = registerAndVerify($this, ['role_hint' => 'provider']);
    $token = $user->createToken('test')->plainTextToken;

    $response = withToken($this, $token)
        ->post('/api/v1/providers/me/profile', [
            'kind' => 'livreur',
            'city' => 'Lomé',
            'fictive_doc' => fakeImage(),
        ]);

    $response->assertCreated()
        ->assertJsonStructure(['id', 'user_pseudonym', 'kind', 'status', 'validated_at', 'rating_avg', 'created_at'])
        ->assertJsonPath('kind', 'livreur')
        ->assertJsonPath('status', 'pending')
        ->assertJsonPath('user_pseudonym', $user->pseudonym);

    // Le compte reste « pending » tant que le profil n'est pas validé.
    expect($user->fresh()->status->value)->toBe('pending');

    // Le fichier fictif est stocké hors webroot.
    expect(Storage::disk('private')->allFiles('provider-docs'))->toHaveCount(1);
});

test('providers/me renvoie le profil, 404 s\'il n\'existe pas', function () {
    [$user] = registerAndVerify($this);
    $token = $user->createToken('test')->plainTextToken;

    withToken($this, $token)
        ->getJson('/api/v1/providers/me')
        ->assertNotFound()
        ->assertJsonPath('message', 'Pas de profil intervenant.');

    ProviderProfile::create([
        'user_id' => $user->id,
        'kind' => 'gardien',
        'status' => 'pending',
    ]);

    withToken($this, $token)
        ->getJson('/api/v1/providers/me')
        ->assertOk()
        ->assertJsonPath('kind', 'gardien');
});

test('providers/me/profile valide les entrées (422)', function (array $fields, string $errorKey) {
    [$user] = registerAndVerify($this, ['role_hint' => 'provider']);
    $token = $user->createToken('test')->plainTextToken;

    $payload = array_merge([
        'kind' => 'livreur',
        'fictive_doc' => fakeImage(),
    ], $fields);

    // UploadedFile ne passe pas par array_merge : on retire la clé si besoin.
    if (isset($fields['fictive_doc']) && $fields['fictive_doc'] === null) {
        unset($payload['fictive_doc']);
    }

    withToken($this, $token)
        ->post('/api/v1/providers/me/profile', $payload)
        ->assertUnprocessable()
        ->assertJsonValidationErrors($errorKey);
})->with([
    'kind invalide' => [['kind' => 'chauffeur'], 'kind'],
    'pièce manquante' => [['fictive_doc' => null], 'fictive_doc'],
]);

/*
|--------------------------------------------------------------------------
| GET /manager/providers + POST /manager/providers/{id}/validate
|--------------------------------------------------------------------------
*/

function providerProfileFor(User $user, string $status = 'pending'): ProviderProfile
{
    return ProviderProfile::create([
        'user_id' => $user->id,
        'kind' => 'livreur',
        'status' => $status,
    ]);
}

test('manager/providers exige le rôle responsable (403)', function () {
    [$client] = registerAndVerify($this); // rôle client
    $clientToken = $client->createToken('test')->plainTextToken;

    withToken($this, $clientToken)
        ->getJson('/api/v1/manager/providers')
        ->assertForbidden()
        ->assertJsonPath('message', 'Action non autorisée pour ce rôle.');

    // Un provider non plus.
    [$provider] = registerAndVerify($this, [
        'email' => 'provider@demo.test', 'pseudonym' => 'ProviderX', 'role_hint' => 'provider',
    ]);
    $providerToken = $provider->createToken('test')->plainTextToken;

    withToken($this, $providerToken)
        ->getJson('/api/v1/manager/providers')
        ->assertForbidden();
});

test('manager/providers liste uniquement les profils en attente', function () {
    [$manager] = makeUser(['role' => 'manager', 'status' => 'active']);
    $managerToken = $manager->createToken('test')->plainTextToken;

    $pendingUser = User::factory()->provider()->create();
    $validatedUser = User::factory()->provider()->create();

    $pending = providerProfileFor($pendingUser, 'pending');
    providerProfileFor($validatedUser, 'validated');

    $data = withToken($this, $managerToken)
        ->getJson('/api/v1/manager/providers')
        ->assertOk()
        ->json('data');

    expect($data)->toHaveCount(1)
        ->and($data[0]['id'])->toBe($pending->id)
        ->and($data[0]['user_pseudonym'])->toBe($pendingUser->pseudonym)
        ->and($data[0]['status'])->toBe('pending');
});

test('validate active le compte en cas de décision validated', function () {
    [$manager] = makeUser(['role' => 'manager', 'status' => 'active']);
    $managerToken = $manager->createToken('test')->plainTextToken;

    $providerUser = User::factory()->provider()->create();
    $profile = providerProfileFor($providerUser, 'pending');

    withToken($this, $managerToken)
        ->postJson("/api/v1/manager/providers/{$profile->id}/validate", [
            'decision' => 'validated',
            'motive' => 'Documents conformes.',
        ])
        ->assertOk()
        ->assertJsonPath('message', 'Décision enregistrée.');

    $profile->refresh();
    expect($profile->status)->toBe(ProviderProfileStatus::Validated)
        ->and($profile->validated_at)->not->toBeNull()
        ->and($profile->validated_by)->toBe($manager->id)
        ->and($providerUser->fresh()->status->value)->toBe('active');
});

test('validate rejected conserve le compte pending', function () {
    [$manager] = makeUser(['role' => 'manager', 'status' => 'active']);
    $managerToken = $manager->createToken('test')->plainTextToken;

    $providerUser = User::factory()->provider()->create();
    $profile = providerProfileFor($providerUser, 'pending');

    withToken($this, $managerToken)
        ->postJson("/api/v1/manager/providers/{$profile->id}/validate", [
            'decision' => 'rejected',
            'motive' => 'Pièce illisible.',
        ])
        ->assertOk();

    expect($profile->fresh()->status)->toBe(ProviderProfileStatus::Rejected)
        ->and($profile->fresh()->validated_at)->toBeNull()
        ->and($providerUser->fresh()->status->value)->toBe('pending');
});

test('validate refuse les non-responsables et les entrées invalides', function () {
    [$client] = registerAndVerify($this);
    $clientToken = $client->createToken('test')->plainTextToken;

    [$manager] = makeUser(['role' => 'manager', 'status' => 'active']);
    $managerToken = $manager->createToken('test')->plainTextToken;

    $providerUser = User::factory()->provider()->create();
    $profile = providerProfileFor($providerUser);

    // Un client ne peut pas valider (403).
    withToken($this, $clientToken)
        ->postJson("/api/v1/manager/providers/{$profile->id}/validate", ['decision' => 'validated'])
        ->assertForbidden();

    // Le responsable ne peut pas envoyer une décision hors enum (422).
    withToken($this, $managerToken)
        ->postJson("/api/v1/manager/providers/{$profile->id}/validate", ['decision' => 'peut-être'])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('decision');

    // Profil inconnu → 404 (route model binding).
    withToken($this, $managerToken)
        ->postJson('/api/v1/manager/providers/'.fake()->uuid().'/validate', ['decision' => 'validated'])
        ->assertNotFound();
});

/*
|--------------------------------------------------------------------------
| LOT 1 corrections — rôle provider requis + stockage privé de fictive_doc
|--------------------------------------------------------------------------
*/

test('seul un compte provider peut déclarer un profil (403 sinon)', function () {
    [$client] = registerAndVerify($this); // rôle client
    $clientToken = $client->createToken('test')->plainTextToken;

    withToken($this, $clientToken)
        ->post('/api/v1/providers/me/profile', [
            'kind' => 'livreur',
            'fictive_doc' => fakeImage(),
        ])
        ->assertForbidden()
        ->assertJsonPath('message', 'Action non autorisée pour ce rôle.');

    // Un manager non plus.
    [$manager] = makeUser(['role' => 'manager', 'status' => 'active']);
    $managerToken = $manager->createToken('test')->plainTextToken;

    withToken($this, $managerToken)
        ->post('/api/v1/providers/me/profile', [
            'kind' => 'livreur',
            'fictive_doc' => fakeImage(),
        ])
        ->assertForbidden();
});

test('fictive_doc est stocké en privé, nom aléatoire, jamais d\'URL publique', function () {
    [$provider] = registerAndVerify($this, [
        'email' => 'doc@demo.test', 'pseudonym' => 'DocUser', 'role_hint' => 'provider',
    ]);
    $token = $provider->createToken('test')->plainTextToken;

    $response = withToken($this, $token)
        ->post('/api/v1/providers/me/profile', [
            'kind' => 'prestataire',
            'fictive_doc' => fakeImage('piece-client.png'),
        ])
        ->assertCreated();

    // La réponse ne contient aucune URL ni chemin de fichier.
    expect($response->getContent())->not->toContain('provider-docs')
        ->and($response->getContent())->not->toContain('.png')
        ->and($response->getContent())->not->toContain('http');

    // Le fichier est sur le disque privé, sous un nom aléatoire (pas le nom client).
    $profile = ProviderProfile::where('user_id', $provider->id)->sole();
    expect($profile->fictive_doc_path)->toMatch('#^provider-docs/[A-Za-z0-9]{40,}\.(png|jpg|webp)$#')
        ->and($profile->fictive_doc_path)->not->toContain('piece-client');

    Storage::disk('private')->assertExists($profile->fictive_doc_path);

    // Le disque privé ne peut générer aucune URL publique (serve=false).
    expect(config('filesystems.disks.private.serve'))->toBeFalse();
});
