<?php

use App\Modules\Identity\Infrastructure\Models\AuthChallenge;
use App\Modules\Identity\Infrastructure\Models\User;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/*
|--------------------------------------------------------------------------
| POST /auth/register — 201 AuthChallenge
|--------------------------------------------------------------------------
*/

test('register crée le défi OTP conforme au contrat', function () {
    $response = $this->postJson('/api/v1/auth/register', registerPayload());

    $response->assertCreated()
        ->assertJsonStructure([
            'challenge_id', 'otp_sent_to_hint', 'expires_in', 'attempts_left', 'simulated_code',
        ])
        ->assertJsonPath('expires_in', 600)
        ->assertJsonPath('attempts_left', 5)
        ->assertJsonPath('simulated_code', '000000')
        ->assertJsonPath('otp_sent_to_hint', 't***@demo.test');

    // Le compte est créé en « pending » et le mot de passe est haché.
    $user = User::where('email', 'testuser@demo.test')->sole();
    expect($user->status->value)->toBe('pending')
        ->and($user->role->value)->toBe('client')
        ->and($user->password)->not->toBe('MotDePasse#2026')
        ->and(Hash::check('MotDePasse#2026', $user->password))->toBeTrue()
        ->and($user->terms_accepted_at)->not->toBeNull();

    // Le défi est bien persisté côté serveur.
    expect(AuthChallenge::count())->toBe(1);
});

test('register provider crée un compte provider pending', function () {
    $this->postJson('/api/v1/auth/register', registerPayload([
        'pseudonym' => 'NouveauLivreur',
        'email' => 'livreur2@demo.test',
        'role_hint' => 'provider',
    ]))->assertCreated();

    $user = User::where('email', 'livreur2@demo.test')->sole();
    expect($user->role->value)->toBe('provider');
});

test('register refuse les données invalides (422)', function (array $overrides, string $field) {
    $this->postJson('/api/v1/auth/register', registerPayload($overrides))
        ->assertUnprocessable()
        ->assertJsonValidationErrors($field);
})->with([
    'pseudonyme trop court' => [['pseudonym' => 'ab'], 'pseudonym'],
    'e-mail invalide' => [['email' => 'pas-un-email'], 'email'],
    'mot de passe trop court' => [[
        'password' => 'court', 'password_confirmation' => 'court',
    ], 'password'],
    'confirmations différentes' => [['password_confirmation' => 'Autre#2026'], 'password'],
    'consentement absent' => [['consent' => false], 'consent'],
    'role_hint invalide' => [['role_hint' => 'admin'], 'role_hint'],
]);

test('register refuse un e-mail déjà utilisé (422)', function () {
    User::factory()->create(['email' => 'testuser@demo.test']);

    $this->postJson('/api/v1/auth/register', registerPayload())
        ->assertUnprocessable()
        ->assertJsonValidationErrors('email');
});

/*
|--------------------------------------------------------------------------
| POST /auth/login — 200 AuthChallenge | 401 | 429
|--------------------------------------------------------------------------
*/

test('login avec de mauvais identifiants renvoie 401', function () {
    User::factory()->create([
        'email' => 'client@demo.test',
        'password' => 'MotDePasse#2026',
    ]);

    $this->postJson('/api/v1/auth/login', [
        'email' => 'client@demo.test',
        'password' => 'mauvais',
    ])->assertUnauthorized()
        ->assertJsonPath('message', 'Identifiants invalides.');

    $this->postJson('/api/v1/auth/login', [
        'email' => 'inconnu@demo.test',
        'password' => 'MotDePasse#2026',
    ])->assertUnauthorized();
});

test('login valide renvoie un défi OTP', function () {
    User::factory()->create([
        'email' => 'client@demo.test',
        'password' => 'MotDePasse#2026',
    ]);

    $this->postJson('/api/v1/auth/login', [
        'email' => 'client@demo.test',
        'password' => 'MotDePasse#2026',
    ])->assertOk()
        ->assertJsonStructure(['challenge_id', 'otp_sent_to_hint', 'simulated_code']);
});

test('login est limité à 5 tentatives par minute (429)', function () {
    User::factory()->create([
        'email' => 'client@demo.test',
        'password' => 'MotDePasse#2026',
    ]);

    foreach (range(1, 5) as $i) {
        $this->postJson('/api/v1/auth/login', [
            'email' => 'client@demo.test',
            'password' => 'mauvais',
        ])->assertUnauthorized();
    }

    $this->postJson('/api/v1/auth/login', [
        'email' => 'client@demo.test',
        'password' => 'mauvais',
    ])->assertStatus(429);
});

/*
|--------------------------------------------------------------------------
| POST /auth/otp/verify — 200 Session | 401 | 422
|--------------------------------------------------------------------------
*/

test('otp/verify émet un jeton et active le compte client', function () {
    [$user] = registerAndVerify($this);

    expect($user->fresh()->status->value)->toBe('active')
        ->and($user->email_verified_at)->not->toBeNull();
});

test('otp/verify renvoie une Session conforme (pas d\'email ni téléphone)', function () {
    $response = $this->postJson('/api/v1/auth/register', registerPayload())->assertCreated();

    $session = $this->postJson('/api/v1/auth/otp/verify', [
        'challenge_id' => $response->json('challenge_id'),
        'code' => '000000',
    ])->assertOk()
        ->assertJsonStructure(['token', 'token_type', 'user'])
        ->assertJsonPath('token_type', 'Bearer')
        ->json();

    // Schéma User du contrat : exactement 6 clés, jamais email/phone.
    expect(array_keys($session['user']))->toEqualCanonicalizing([
        'id', 'pseudonym', 'role', 'status', 'avatar_url', 'rating_avg',
    ])
        ->and($session['user']['email'] ?? null)->toBeNull()
        ->and($session['user']['phone'] ?? null)->toBeNull();
});

test('otp/verify refuse un mauvais code avec attempts_left', function () {
    $challengeId = $this->postJson('/api/v1/auth/register', registerPayload())
        ->assertCreated()->json('challenge_id');

    $this->postJson('/api/v1/auth/otp/verify', [
        'challenge_id' => $challengeId,
        'code' => '123456',
    ])->assertUnauthorized()
        ->assertJsonPath('message', 'Code incorrect.')
        ->assertJsonPath('attempts_left', 4);
});

test('otp/verify bloque après 5 échecs (422)', function () {
    $challengeId = $this->postJson('/api/v1/auth/register', registerPayload())
        ->assertCreated()->json('challenge_id');

    foreach (range(1, 5) as $i) {
        $this->postJson('/api/v1/auth/otp/verify', [
            'challenge_id' => $challengeId,
            'code' => '123456',
        ]);
    }

    $this->postJson('/api/v1/auth/otp/verify', [
        'challenge_id' => $challengeId,
        'code' => '000000',
    ])->assertUnprocessable()
        ->assertJsonPath('message', 'Trop de tentatives. Connectez-vous à nouveau.');
});

test('otp/verify refuse un défi inconnu ou expiré (401)', function () {
    $this->postJson('/api/v1/auth/otp/verify', [
        'challenge_id' => (string) Str::uuid(),
        'code' => '000000',
    ])->assertUnauthorized();

    // Défi expiré : on le crée puis on le fait expirer.
    $challengeId = $this->postJson('/api/v1/auth/register', registerPayload([
        'email' => 'expire@demo.test', 'pseudonym' => 'Expire',
    ]))->assertCreated()->json('challenge_id');

    AuthChallenge::findOrFail($challengeId)->forceFill(['expires_at' => now()->subMinute()])->save();

    $this->postJson('/api/v1/auth/otp/verify', [
        'challenge_id' => $challengeId,
        'code' => '000000',
    ])->assertUnauthorized()
        ->assertJsonPath('message', 'Code expiré, demandez un nouveau code.');
});

test('un défi consommé ne peut pas être rejoué', function () {
    $challengeId = $this->postJson('/api/v1/auth/register', registerPayload())
        ->assertCreated()->json('challenge_id');

    $this->postJson('/api/v1/auth/otp/verify', [
        'challenge_id' => $challengeId, 'code' => '000000',
    ])->assertOk();

    $this->postJson('/api/v1/auth/otp/verify', [
        'challenge_id' => $challengeId, 'code' => '000000',
    ])->assertUnauthorized();
});

test('otp/resend prolonge le défi, 404 si inconnu', function () {
    $challengeId = $this->postJson('/api/v1/auth/register', registerPayload())
        ->assertCreated()->json('challenge_id');

    $this->postJson('/api/v1/auth/otp/resend', ['challenge_id' => $challengeId])
        ->assertOk()
        ->assertJsonPath('challenge_id', $challengeId)
        ->assertJsonPath('attempts_left', 5);

    $this->postJson('/api/v1/auth/otp/resend', [
        'challenge_id' => (string) Str::uuid(),
    ])->assertNotFound()
        ->assertJsonPath('message', 'Défi introuvable.');
});

/*
|--------------------------------------------------------------------------
| POST /auth/logout + GET /auth/me
|--------------------------------------------------------------------------
*/

test('logout révoque le jeton (204 puis 401 sur /me)', function () {
    [$user] = registerAndVerify($this);
    $plain = $user->createToken('test')->plainTextToken;

    withToken($this, $plain)
        ->postJson('/api/v1/auth/logout')
        ->assertNoContent();

    withToken($this, $plain)
        ->getJson('/api/v1/auth/me')
        ->assertUnauthorized();
});

test('me renvoie MeUser : email visible pour soi, jamais le téléphone', function () {
    [$user] = registerAndVerify($this);
    $plain = $user->createToken('test')->plainTextToken;

    $me = withToken($this, $plain)
        ->getJson('/api/v1/auth/me')
        ->assertOk()
        ->json();

    // Schéma MeUser du contrat : User + email (le titulaire voit sa propre
    // adresse, nécessaire au formulaire de profil).
    expect(array_keys($me))->toEqualCanonicalizing([
        'id', 'pseudonym', 'role', 'status', 'avatar_url', 'rating_avg', 'email',
    ])
        ->and($me['email'])->toBe($user->email)
        ->and($me['phone'] ?? null)->toBeNull();
});

test('les routes protégées refusent les anonymes (401)', function () {
    $this->postJson('/api/v1/auth/logout')->assertUnauthorized();
    $this->getJson('/api/v1/auth/me')->assertUnauthorized();
    $this->getJson('/api/v1/providers/me')->assertUnauthorized();
});

/*
|--------------------------------------------------------------------------
| Règle n°1 : aucune fuite d'e-mail/téléphone d'autrui
|--------------------------------------------------------------------------
*/

test('aucune réponse ne fuit l\'email ni le téléphone d\'un autre utilisateur', function () {
    // Deux comptes : la victime et l'observateur.
    $victim = User::factory()->create([
        'email' => 'victime.secrete@demo.test',
        'phone' => '+22890000000',
        'pseudonym' => 'Victime',
    ]);
    [$observer] = registerAndVerify($this, [
        'email' => 'observateur@demo.test',
        'pseudonym' => 'Observateur',
    ]);

    // Toutes les réponses accessibles à l'observateur ne doivent contenir
    // aucune trace des coordonnées de la victime.
    $endpoints = [
        '/api/v1/auth/me',
        '/api/v1/providers/me',
    ];

    $observerToken = $observer->createToken('test')->plainTextToken;

    foreach ($endpoints as $uri) {
        $response = withToken($this, $observerToken)
            ->getJson($uri);

        expect($response->getContent())->not->toContain('victime.secrete@demo.test')
            ->and($response->getContent())->not->toContain('+22890000000');
    }
});

/*
|--------------------------------------------------------------------------
| LOT 1 corrections — OTP aléatoire hors démo + limitation otp/verify & resend
|--------------------------------------------------------------------------
*/

test('hors environnements de démo, l\'OTP est aléatoire et simulated_code est null', function () {
    // Simule un environnement de production.
    $this->app->instance('env', 'production');

    $response = $this->postJson('/api/v1/auth/register', registerPayload([
        'email' => 'prod@demo.test', 'pseudonym' => 'ProdUser',
    ]))->assertCreated();

    // Le code simulé ne fuite plus dans la réponse.
    expect($response->json('simulated_code'))->toBeNull();

    // Le code stocké est un aléatoire à 6 chiffres, pas 000000.
    $challenge = AuthChallenge::findOrFail($response->json('challenge_id'));
    expect($challenge->code)->toMatch('/^[0-9]{6}$/')
        ->and($challenge->code)->not->toBe('000000');

    // La vérification fonctionne avec le vrai code (lu en base, canal réel
    // non implémenté — en prod il serait envoyé par SMS/e-mail).
    $this->postJson('/api/v1/auth/otp/verify', [
        'challenge_id' => $challenge->id,
        'code' => $challenge->code,
    ])->assertOk();
});

test('otp/verify est limité à 10 requêtes par défi et 30 par IP (429)', function () {
    $challengeId = $this->postJson('/api/v1/auth/register', registerPayload())
        ->assertCreated()->json('challenge_id');

    // 5 échecs → attempts_left à 0 (401), puis 422 tant que le throttle tient.
    foreach (range(1, 10) as $i) {
        $this->postJson('/api/v1/auth/otp/verify', [
            'challenge_id' => $challengeId, 'code' => '123456',
        ]);
    }

    // 11e requête sur le même défi → 429 (limite par défi = 10/min).
    $this->postJson('/api/v1/auth/otp/verify', [
        'challenge_id' => $challengeId, 'code' => '123456',
    ])->assertStatus(429);
});

test('otp/resend est limité à 3 renvois par défi (429) sans reset des tentatives', function () {
    $challengeId = $this->postJson('/api/v1/auth/register', registerPayload())
        ->assertCreated()->json('challenge_id');

    // Grille une tentative pour abaisser attempts_left à 4.
    $this->postJson('/api/v1/auth/otp/verify', [
        'challenge_id' => $challengeId, 'code' => '123456',
    ])->assertUnauthorized()->assertJsonPath('attempts_left', 4);

    // 3 renvois autorisés : attempts_left reste à 4 (pas de reset).
    foreach (range(1, 3) as $i) {
        $this->postJson('/api/v1/auth/otp/resend', ['challenge_id' => $challengeId])
            ->assertOk()
            ->assertJsonPath('attempts_left', 4);
    }

    // 4e renvoi sur le même défi → 429.
    $this->postJson('/api/v1/auth/otp/resend', ['challenge_id' => $challengeId])
        ->assertStatus(429);
});
