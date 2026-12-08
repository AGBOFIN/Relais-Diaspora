<?php

use App\Modules\Identity\Infrastructure\Models\ProviderProfile;
use App\Modules\Requests\Infrastructure\Models\Offer;

/*
|--------------------------------------------------------------------------
| POST/GET /requests/{id}/offers — propositions des intervenants
|--------------------------------------------------------------------------
*/

test('un intervenant validé peut proposer une offre (201)', function () {
    [$client] = makeUser();
    [$provider, $providerToken] = validatedProvider($this, ['pseudonym' => 'KofiTest']);
    $request = publishedRequest($client);

    withToken($this, $providerToken)
        ->postJson("/api/v1/requests/{$request->id}/offers", [
            'price_xof' => 12000,
            'delay_hours' => 6,
            'note' => 'Je passe demain matin.',
        ])
        ->assertCreated()
        ->assertJsonPath('request_id', $request->id)
        ->assertJsonPath('provider_pseudonym', 'KofiTest')
        ->assertJsonPath('price_xof', 12000)
        ->assertJsonPath('delay_hours', 6)
        ->assertJsonPath('status', 'proposed')
        // Le schéma Offer n'expose pas la note libre.
        ->assertJsonMissingPath('note');
});

test('une seule offre par intervenant et par demande (409)', function () {
    [$client] = makeUser();
    [$provider, $providerToken] = validatedProvider($this);
    $request = publishedRequest($client);

    withToken($this, $providerToken)
        ->postJson("/api/v1/requests/{$request->id}/offers", [
            'price_xof' => 10000, 'delay_hours' => 5,
        ])->assertCreated();

    withToken($this, $providerToken)
        ->postJson("/api/v1/requests/{$request->id}/offers", [
            'price_xof' => 9000, 'delay_hours' => 3,
        ])
        ->assertStatus(409)
        ->assertJsonPath('message', 'Vous avez déjà proposé une offre.');

    expect(Offer::where('request_id', $request->id)->count())->toBe(1);
});

test('offre refusée : client, provider non validé, demande clôturée', function (string $scenario) {
    [$client] = makeUser();
    $request = publishedRequest($client);

    if ($scenario === 'client') {
        // Un client ne peut pas proposer d'offre (role:provider → 403).
        $token = $client->createToken('t')->plainTextToken;
        withToken($this, $token)
            ->postJson("/api/v1/requests/{$request->id}/offers", [
                'price_xof' => 1000, 'delay_hours' => 2,
            ])->assertForbidden();
    }

    if ($scenario === 'non-validated') {
        // Provider SANS profil validé → provider.validated → 403.
        [$provider, $token] = makeUser(['role' => 'provider', 'status' => 'active']);
        ProviderProfile::create([
            'user_id' => $provider->id,
            'kind' => 'livreur',
            'status' => 'pending',
        ]);
        [$user2, $token2] = makeUser(['role' => 'provider', 'status' => 'active']); // aucun profil
        foreach ([$token, $token2] as $t) {
            withToken($this, $t)
                ->postJson("/api/v1/requests/{$request->id}/offers", [
                    'price_xof' => 1000, 'delay_hours' => 2,
                ])->assertForbidden();
        }
    }

    if ($scenario === 'closed') {
        $request->forceFill(['status' => 'attributed'])->save();
        [$provider, $token] = validatedProvider($this);
        withToken($this, $token)
            ->postJson("/api/v1/requests/{$request->id}/offers", [
                'price_xof' => 1000, 'delay_hours' => 2,
            ])->assertStatus(409);
    }
})->with(['client', 'non-validated', 'closed']);

test('GET /requests/{id}/offers : visibilité selon la demande', function () {
    [$client, $clientToken] = registerAndVerify($this);
    [$provider, $providerToken] = validatedProvider($this);
    [$stranger] = makeUser(['email' => 'bystander@demo.test']);

    $request = publishedRequest($client);
    Offer::create([
        'request_id' => $request->id,
        'provider_id' => $provider->id,
        'price_xof' => 8000,
        'delay_hours' => 4,
        'status' => 'proposed',
    ]);

    // Propriétaire et provider (demande ouverte) voient les offres.
    foreach ([$clientToken, $providerToken] as $token) {
        withToken($this, $token)
            ->getJson("/api/v1/requests/{$request->id}/offers")
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.price_xof', 8000);
    }

    // Un client tiers → 403 (il ne voit pas la demande des autres).
    withToken($this, $stranger->createToken('t')->plainTextToken)
        ->getJson("/api/v1/requests/{$request->id}/offers")
        ->assertForbidden();
});

test('validation des champs d\'offre (422)', function () {
    [$client] = makeUser();
    [$provider, $providerToken] = validatedProvider($this);
    $request = publishedRequest($client);

    withToken($this, $providerToken)
        ->postJson("/api/v1/requests/{$request->id}/offers", [
            'price_xof' => 0, 'delay_hours' => 900,
        ])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['price_xof', 'delay_hours']);
});
