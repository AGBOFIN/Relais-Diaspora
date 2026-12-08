<?php

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\URL;

/*
|--------------------------------------------------------------------------
| PATCH /auth/me — pseudonyme immédiat, e-mail via OTP
|--------------------------------------------------------------------------
*/

test('patch /auth/me met à jour le pseudonyme et renvoie MeUser', function () {
    [$user] = registerAndVerify($this);
    $plain = $user->createToken('test')->plainTextToken;

    $me = withToken($this, $plain)
        ->patchJson('/api/v1/auth/me', ['pseudonym' => 'NouveauPseudo'])
        ->assertOk()
        ->assertJsonPath('pseudonym', 'NouveauPseudo')
        ->assertJsonPath('email', $user->email)
        ->json();

    expect(array_keys($me))->toEqualCanonicalizing([
        'id', 'pseudonym', 'role', 'status', 'avatar_url', 'rating_avg', 'email',
    ]);
});

test('patch /auth/me refuse un pseudonyme avec coordonnées (422)', function () {
    [$user] = registerAndVerify($this);
    $plain = $user->createToken('test')->plainTextToken;

    withToken($this, $plain)
        ->patchJson('/api/v1/auth/me', ['pseudonym' => 'Kofi +228 90 12 34 56'])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('pseudonym');

    // Le pseudonyme n'a pas été modifié.
    expect($user->fresh()->pseudonym)->toBe($user->pseudonym);
});

test('patch /auth/me refuse un pseudonyme déjà pris (422)', function () {
    registerAndVerify($this, ['email' => 'a@demo.test', 'pseudonym' => 'Alpha']);
    [$user] = registerAndVerify($this, ['email' => 'b@demo.test', 'pseudonym' => 'Beta']);
    $plain = $user->createToken('test')->plainTextToken;

    withToken($this, $plain)
        ->patchJson('/api/v1/auth/me', ['pseudonym' => 'Alpha'])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('pseudonym');
});

test('patch /auth/me sans champ → 422', function () {
    [$user] = registerAndVerify($this);
    $plain = $user->createToken('test')->plainTextToken;

    withToken($this, $plain)
        ->patchJson('/api/v1/auth/me', [])
        ->assertUnprocessable();
});

test('changement d\'email : 202 + défi, adresse inchangée tant que l\'OTP n\'est pas vérifié', function () {
    [$user] = registerAndVerify($this, ['email' => 'ancien@demo.test']);
    $plain = $user->createToken('test')->plainTextToken;
    $oldEmail = $user->email;

    $challenge = withToken($this, $plain)
        ->patchJson('/api/v1/auth/me', ['email' => 'nouveau@demo.test'])
        ->assertAccepted()
        ->assertJsonStructure(['challenge_id', 'otp_sent_to_hint', 'expires_in', 'attempts_left', 'simulated_code'])
        ->assertJsonPath('otp_sent_to_hint', 'n***@demo.test')
        ->json();

    // L'ancienne adresse reste en place ; la nouvelle est « pending ».
    $fresh = $user->fresh();
    expect($fresh->email)->toBe($oldEmail)
        ->and($fresh->pending_email)->toBe('nouveau@demo.test');

    // L'ancienne adresse permet toujours de se connecter entre-temps.
    $this->postJson('/api/v1/auth/login', [
        'email' => $oldEmail, 'password' => 'MotDePasse#2026',
    ])->assertOk();

    // OTP vérifié → l'adresse est réellement remplacée.
    withToken($this, $plain)
        ->postJson('/api/v1/auth/otp/verify', [
            'challenge_id' => $challenge['challenge_id'],
            'code' => '000000',
        ])
        ->assertOk();

    $fresh = $user->fresh();
    expect($fresh->email)->toBe('nouveau@demo.test')
        ->and($fresh->pending_email)->toBeNull();

    // Et la nouvelle adresse sert désormais à la connexion.
    $this->postJson('/api/v1/auth/login', [
        'email' => 'nouveau@demo.test', 'password' => 'MotDePasse#2026',
    ])->assertOk();
});

test('patch /auth/me email déjà utilisé → 422 générique', function () {
    registerAndVerify($this, ['email' => 'pris@demo.test', 'pseudonym' => 'Preneur']);
    [$user] = registerAndVerify($this, ['email' => 'libre@demo.test']);
    $plain = $user->createToken('test')->plainTextToken;

    withToken($this, $plain)
        ->patchJson('/api/v1/auth/me', ['email' => 'pris@demo.test'])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('email');
});

test('patch /auth/me pseudonyme + email : pseudonyme immédiat, email en attente', function () {
    [$user] = registerAndVerify($this);
    $plain = $user->createToken('test')->plainTextToken;

    withToken($this, $plain)
        ->patchJson('/api/v1/auth/me', [
            'pseudonym' => 'Mixte',
            'email' => 'mixte@demo.test',
        ])
        ->assertAccepted();

    $fresh = $user->fresh();
    expect($fresh->pseudonym)->toBe('Mixte')
        ->and($fresh->email)->not->toBe('mixte@demo.test')
        ->and($fresh->pending_email)->toBe('mixte@demo.test');
});

/*
|--------------------------------------------------------------------------
| Avatar — upload, suppression, service de l'image
|--------------------------------------------------------------------------
*/

test('avatar upload → réponse User avec avatar_url signé, image stockée en JPEG 512', function () {
    Storage::fake('private');
    [$user] = registerAndVerify($this);
    $plain = $user->createToken('test')->plainTextToken;

    $response = withToken($this, $plain)
        ->post('/api/v1/auth/me/avatar', ['avatar' => fakeImage('avatar.png')])
        ->assertOk()
        ->assertJsonStructure(['id', 'pseudonym', 'role', 'status', 'avatar_url', 'rating_avg'])
        ->json();

    // avatar_url = URL signée temporaire, jamais le chemin brut.
    expect($response['avatar_url'])->toBeString()
        ->and($response['avatar_url'])->toContain('signature=')
        ->and($response['avatar_url'])->toContain('expires=')
        ->and($response['avatar_url'])->not->toContain('avatars/');

    // Le fichier est un JPEG 512×512 (PNG source → ré-encodé).
    $path = $user->fresh()->avatar_url;
    expect($path)->toStartWith('avatars/')->toEndWith('.jpg');

    $bytes = Storage::disk('private')->get($path);
    expect(substr($bytes, 0, 2))->toBe("\xFF\xD8") // magic JPEG
        ->and(getimagesizefromstring($bytes))->not->toBeFalse();

    $size = getimagesizefromstring($bytes);
    expect($size[0])->toBe(512)->and($size[1])->toBe(512);
});

test('avatar : mauvais type et fichier trop gros refusés (422)', function () {
    Storage::fake('private');
    [$user] = registerAndVerify($this);
    $plain = $user->createToken('test')->plainTextToken;

    withToken($this, $plain)
        ->post('/api/v1/auth/me/avatar', [
            'avatar' => UploadedFile::fake()->create('doc.pdf', 100, 'application/pdf'),
        ])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('avatar');

    withToken($this, $plain)
        ->post('/api/v1/auth/me/avatar', [
            'avatar' => UploadedFile::fake()->image('gros.jpg')->size(3000),
        ])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('avatar');

    expect($user->fresh()->avatar_url)->toBeNull();
});

test('avatar : les métadonnées EXIF sont supprimées par le ré-encodage', function () {
    Storage::fake('private');
    [$user] = registerAndVerify($this);
    $plain = $user->createToken('test')->plainTextToken;

    // JPEG 2×2 valide + segment APP1 « Exif » injecté à la main (GD ne
    // sait pas écrire d'EXIF, on fabrique le marqueur réel).
    $img = imagecreatetruecolor(2, 2);
    ob_start();
    imagejpeg($img);
    $jpeg = (string) ob_get_clean();
    imagedestroy($img);

    $payload = 'Exif'."\0\0".'DONNEES_GPS_SECRETES';
    $app1 = "\xFF\xE1".pack('n', 2 + strlen($payload)).$payload;
    $withExif = substr($jpeg, 0, 2).$app1.substr($jpeg, 2);

    withToken($this, $plain)
        ->post('/api/v1/auth/me/avatar', [
            'avatar' => UploadedFile::fake()->createWithContent('avatar.jpg', $withExif),
        ])
        ->assertOk();

    $stored = Storage::disk('private')->get($user->fresh()->avatar_url);
    expect($stored)->not->toContain('Exif')
        ->and($stored)->not->toContain('DONNEES_GPS_SECRETES')
        ->and(substr($stored, 0, 2))->toBe("\xFF\xD8");
});

test('avatar : suppression → 200 User sans photo, puis 404', function () {
    Storage::fake('private');
    [$user] = registerAndVerify($this);
    $plain = $user->createToken('test')->plainTextToken;

    // Aucune photo → 404.
    withToken($this, $plain)
        ->deleteJson('/api/v1/auth/me/avatar')
        ->assertNotFound();

    withToken($this, $plain)
        ->post('/api/v1/auth/me/avatar', ['avatar' => fakeImage('a.png')])
        ->assertOk();

    $response = withToken($this, $plain)
        ->deleteJson('/api/v1/auth/me/avatar')
        ->assertOk()
        ->json();

    expect($response['avatar_url'])->toBeNull()
        ->and($user->fresh()->avatar_url)->toBeNull()
        ->and(Storage::disk('private')->allFiles('avatars'))->toBe([]);
});

test('avatar : l\'image se sert via URL signée — propriétaire OK, étranger 403, expirée 403', function () {
    Storage::fake('private');
    [$owner] = registerAndVerify($this, ['email' => 'proprio@demo.test']);
    $ownerToken = $owner->createToken('t')->plainTextToken;

    $avatarUrl = withToken($this, $ownerToken)
        ->post('/api/v1/auth/me/avatar', ['avatar' => fakeImage('a.png')])
        ->assertOk()
        ->json('avatar_url');

    $path = parse_url($avatarUrl, PHP_URL_PATH).'?'.parse_url($avatarUrl, PHP_URL_QUERY);

    // Propriétaire : 200 image/jpeg + no-store.
    $res = withToken($this, $ownerToken)->get($path)->assertOk();
    expect($res->headers->get('Cache-Control'))->toContain('no-store')
        ->and($res->headers->get('Content-Type'))->toContain('image/jpeg');

    // Étranger sans relation : 403 (signature valide mais accès refusé).
    [$stranger] = registerAndVerify($this, ['email' => 'etranger@demo.test', 'pseudonym' => 'Etranger']);
    $strangerToken = $stranger->createToken('t')->plainTextToken;

    withToken($this, $strangerToken)->get($path)->assertForbidden();

    // URL signée expirée : 403 même pour le propriétaire.
    $expired = URL::temporarySignedRoute(
        'users.avatar', now()->subMinute(), ['user' => $owner->id],
    );
    $expiredPath = parse_url($expired, PHP_URL_PATH).'?'.parse_url($expired, PHP_URL_QUERY);

    withToken($this, $ownerToken)->get($expiredPath)->assertForbidden();
});

test('avatar : un participant de mission partagée peut voir la photo', function () {
    Storage::fake('private');
    // demoMission crée client + provider + mission réels via l'API.
    [$client, $clientToken, $provider, $providerToken] = demoMission($this);

    // Le provider dépose sa photo.
    $avatarUrl = withToken($this, $providerToken)
        ->post('/api/v1/auth/me/avatar', ['avatar' => fakeImage('p.png')])
        ->assertOk()
        ->json('avatar_url');

    $path = parse_url($avatarUrl, PHP_URL_PATH).'?'.parse_url($avatarUrl, PHP_URL_QUERY);

    // Le client de la mission peut la voir.
    withToken($this, $clientToken)->get($path)->assertOk();
});

test('avatar : un manager peut voir la photo de n\'importe quel utilisateur', function () {
    Storage::fake('private');
    [$owner] = registerAndVerify($this, ['email' => 'owner@demo.test']);
    $ownerToken = $owner->createToken('t')->plainTextToken;

    $avatarUrl = withToken($this, $ownerToken)
        ->post('/api/v1/auth/me/avatar', ['avatar' => fakeImage('a.png')])
        ->assertOk()
        ->json('avatar_url');
    $path = parse_url($avatarUrl, PHP_URL_PATH).'?'.parse_url($avatarUrl, PHP_URL_QUERY);

    [$manager] = makeUser(['role' => 'manager', 'status' => 'active']);
    $managerToken = $manager->createToken('t')->plainTextToken;

    withToken($this, $managerToken)->get($path)->assertOk();
});

/*
|--------------------------------------------------------------------------
| Limitation de débit + confidentialité
|--------------------------------------------------------------------------
*/

test('patch /auth/me est limité à 10 requêtes par minute (429)', function () {
    [$user] = registerAndVerify($this);
    $plain = $user->createToken('test')->plainTextToken;

    // 10 requêtes (même invalides) → 422 ; la 11e → 429.
    foreach (range(1, 10) as $i) {
        withToken($this, $plain)
            ->patchJson('/api/v1/auth/me', [])
            ->assertUnprocessable();
    }

    withToken($this, $plain)
        ->patchJson('/api/v1/auth/me', ['pseudonym' => 'EncoreUnNom'])
        ->assertStatus(429);
});

test('la réponse 202 ne fuit ni l\'ancienne ni la nouvelle adresse complète', function () {
    [$user] = registerAndVerify($this, ['email' => 'secret@demo.test']);
    $plain = $user->createToken('test')->plainTextToken;

    $body = withToken($this, $plain)
        ->patchJson('/api/v1/auth/me', ['email' => 'inconnu@demo.test'])
        ->assertAccepted()
        ->getContent();

    // Seul l'indice masqué sort ; jamais l'adresse complète.
    expect($body)->not->toContain('inconnu@demo.test')
        ->and($body)->not->toContain('secret@demo.test')
        ->and($body)->toContain('i***@demo.test');
});
