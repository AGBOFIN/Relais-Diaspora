<?php

use App\Modules\Identity\Infrastructure\Models\ProviderProfile;
use App\Modules\Requests\Infrastructure\Models\Offer;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;

/*
|--------------------------------------------------------------------------
| DELETE /auth/me — anonymisation définitive (loi togolaise 2019-014)
|--------------------------------------------------------------------------
*/

test('delete /auth/me anonymise le compte, efface les données perso et révoque les jetons', function () {
    [$user] = registerAndVerify($this, ['email' => 'a-effacer@demo.test']);
    $plain = $user->createToken('test')->plainTextToken;

    withToken($this, $plain)
        ->deleteJson('/api/v1/auth/me')
        ->assertNoContent();

    $fresh = $user->fresh();

    // Pseudonyme et e-mail remplacés — plus aucune donnée personnelle.
    expect($fresh->pseudonym)->toBe('Utilisateur supprimé')
        ->and($fresh->email)->not->toBe('a-effacer@demo.test')
        ->and($fresh->email)->toEndWith('@deleted.local')
        ->and($fresh->phone)->toBeNull()
        ->and($fresh->pending_email)->toBeNull()
        ->and($fresh->avatar_url)->toBeNull()
        // Le mot de passe d'origine ne fonctionne plus.
        ->and(Hash::check('MotDePasse#2026', $fresh->password))->toBeFalse();

    // L'ancien jeton est révoqué.
    withToken($this, $plain)->getJson('/api/v1/auth/me')->assertUnauthorized();

    // La ligne existe encore (anonymisée) : l'historique partagé survit.
    expect($fresh->exists)->toBeTrue();
});

test('delete /auth/me → 409 tant qu\'une mission est en cours, 204 une fois clôturée', function () {
    // Mission attribuée (non terminale) pour le client ET le fournisseur.
    [$client, $clientToken, $provider, $providerToken, $mission] = demoMission($this);

    withToken($this, $clientToken)
        ->deleteJson('/api/v1/auth/me')
        ->assertStatus(409);

    withToken($this, $providerToken)
        ->deleteJson('/api/v1/auth/me')
        ->assertStatus(409);

    // Mission clôturée → suppression autorisée.
    $mission->forceFill(['status' => 'confirmee'])->save();

    withToken($this, $clientToken)
        ->deleteJson('/api/v1/auth/me')
        ->assertNoContent();
});

test('delete /auth/me → 409 si une demande est publiée, 204 après annulation', function () {
    [$client, $clientToken] = registerAndVerify($this);
    $request = publishedRequest($client);

    withToken($this, $clientToken)
        ->deleteJson('/api/v1/auth/me')
        ->assertStatus(409);

    $request->forceFill(['status' => 'cancelled'])->save();

    withToken($this, $clientToken)
        ->deleteJson('/api/v1/auth/me')
        ->assertNoContent();
});

test('delete /auth/me efface l\'avatar, le profil intervenant et son document', function () {
    Storage::fake('private');
    [$provider, $providerToken] = validatedProvider($this);

    // Avatar + document fictif sur le disque privé.
    withToken($this, $providerToken)
        ->post('/api/v1/auth/me/avatar', ['avatar' => fakeImage('a.png')])
        ->assertOk();

    Storage::disk('private')->put('provider-docs/pièce.pdf', 'DOC');
    ProviderProfile::where('user_id', $provider->id)
        ->update(['fictive_doc_path' => 'provider-docs/pièce.pdf']);

    withToken($this, $providerToken)
        ->deleteJson('/api/v1/auth/me')
        ->assertNoContent();

    // Plus aucun fichier privé, plus de profil intervenant.
    expect(Storage::disk('private')->allFiles())->toBe([])
        ->and(ProviderProfile::where('user_id', $provider->id)->exists())->toBeFalse();
});

test('delete /auth/me retire les offres proposées pour ne pas attribuer une mission à un compte anonymisé', function () {
    [$client] = registerAndVerify($this, ['email' => 'client-offre@demo.test']);
    [$provider, $providerToken] = validatedProvider($this);
    $request = publishedRequest($client);

    $offer = Offer::create([
        'request_id' => $request->id, 'provider_id' => $provider->id,
        'price_xof' => 5000, 'delay_hours' => 3, 'status' => 'proposed',
    ]);

    withToken($this, $providerToken)
        ->deleteJson('/api/v1/auth/me')
        ->assertNoContent();

    expect($offer->fresh()->status->value)->toBe('withdrawn');
});

test('delete /auth/me conserve la mission partagée pour l\'autre partie', function () {
    [$client, $clientToken, $provider, , $mission] = demoMission($this);
    $mission->forceFill(['status' => 'confirmee'])->save();

    withToken($this, $clientToken)
        ->deleteJson('/api/v1/auth/me')
        ->assertNoContent();

    // La mission et son client (anonymisé) subsistent pour le fournisseur.
    $fresh = $mission->fresh();
    expect($fresh)->not->toBeNull()
        ->and($fresh->client->pseudonym)->toBe('Utilisateur supprimé');
});
