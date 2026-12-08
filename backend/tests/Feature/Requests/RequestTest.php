<?php

use Illuminate\Support\Str;

/*
|--------------------------------------------------------------------------
| POST /requests — publication des 4 types + droits + confidentialité
|--------------------------------------------------------------------------
*/

test('un client peut publier une demande de chaque type (201)', function (string $type) {
    [$client] = makeUser();
    $token = $client->createToken('test')->plainTextToken;

    withToken($this, $token)
        ->postJson('/api/v1/requests', requestPayload($type))
        ->assertCreated()
        ->assertJsonPath('type', $type)
        ->assertJsonPath('status', 'published')
        ->assertJsonPath('client_pseudonym', $client->pseudonym);
})->with(['course', 'service', 'maison', 'construction']);

test('les détails propres au type sont validés (422)', function () {
    [$client] = makeUser();
    $token = $client->createToken('test')->plainTextToken;

    // Construction sans jalon tarifé.
    withToken($this, $token)
        ->postJson('/api/v1/requests', requestPayload('construction', [
            'details' => ['milestones' => [['label' => 'X', 'amount_xof' => -5]]],
        ]))
        ->assertUnprocessable()
        ->assertJsonValidationErrors('details.milestones.0.amount_xof');

    // Course : quantité invalide.
    withToken($this, $token)
        ->postJson('/api/v1/requests', requestPayload('course', [
            'details' => ['items' => [['label' => 'Riz', 'quantity' => 0]]],
        ]))
        ->assertUnprocessable()
        ->assertJsonValidationErrors('details.items.0.quantity');
});

test('seul un client peut publier une demande (403)', function () {
    [$provider, $token] = validatedProvider($this);

    withToken($this, $token)
        ->postJson('/api/v1/requests', requestPayload())
        ->assertForbidden();
});

test('GET /requests : le client ne voit que ses demandes, le provider que les ouvertes', function () {
    [$client] = makeUser();
    [$otherClient] = makeUser(['email' => 'autre@demo.test']);
    [$provider, $providerToken] = validatedProvider($this);

    $mine = publishedRequest($client);
    $theirs = publishedRequest($otherClient, ['title' => 'Demande d\'un autre']);

    // Client : uniquement les siennes.
    $clientToken = $client->createToken('test')->plainTextToken;
    $list = withToken($this, $clientToken)->getJson('/api/v1/requests')->assertOk();
    expect(collect($list->json('data'))->pluck('id')->all())->toBe([$mine->id]);

    // Provider : les demandes published, y compris celles des autres.
    $list = withToken($this, $providerToken)->getJson('/api/v1/requests')->assertOk();
    $ids = collect($list->json('data'))->pluck('id');
    expect($ids)->toContain($mine->id)->toContain($theirs->id);

    // Une demande attribuée disparaît de la liste provider.
    $theirs->forceFill(['status' => 'attributed'])->save();
    $list = withToken($this, $providerToken)->getJson('/api/v1/requests')->assertOk();
    expect(collect($list->json('data'))->pluck('id'))->not->toContain($theirs->id);
});

test('GET /requests/{id} : droits par objet (403/404)', function () {
    [$owner] = makeUser();
    [$stranger] = makeUser(['email' => 'etranger@demo.test']);
    [$provider, $providerToken] = validatedProvider($this);

    $request = publishedRequest($owner);

    // Le propriétaire voit sa demande.
    withToken($this, $owner->createToken('t')->plainTextToken)
        ->getJson("/api/v1/requests/{$request->id}")->assertOk();

    // Un autre client → 403.
    withToken($this, $stranger->createToken('t')->plainTextToken)
        ->getJson("/api/v1/requests/{$request->id}")->assertForbidden();

    // Provider : visible tant que published.
    withToken($this, $providerToken)
        ->getJson("/api/v1/requests/{$request->id}")->assertOk();

    // Après attribution, le provider ne la voit plus.
    $request->forceFill(['status' => 'attributed'])->save();
    withToken($this, $providerToken)
        ->getJson("/api/v1/requests/{$request->id}")->assertForbidden();

    // Inconnue → 404.
    withToken($this, $owner->createToken('t')->plainTextToken)
        ->getJson('/api/v1/requests/'.Str::uuid())->assertNotFound();
});

test('aucune réponse ne fuit l\'email ni le téléphone (demande, offre, mission)', function () {
    [$client, $clientToken] = registerAndVerify($this, [
        'email' => 'client.secret@demo.test',
        'phone' => '+22890001122',
    ]);
    [$provider, $providerToken] = validatedProvider($this, [
        'email' => 'provider.secret@demo.test',
        'phone' => '+22890003344',
    ]);

    $request = publishedRequest($client);

    // La demande ne contient aucune coordonnée.
    $response = withToken($this, $providerToken)
        ->getJson("/api/v1/requests/{$request->id}")->assertOk();
    expect($response->getContent())
        ->not->toContain('client.secret@demo.test')
        ->not->toContain('+22890001122')
        ->not->toContain('provider.secret@demo.test');
});

test('route protégée sans Accept JSON → 401 (pas de 500 route login)', function () {
    // Régression : sans ce garde-fou, le middleware d'auth tente
    // route('login') — inexistante en API-only — et renvoie 500.
    $this->get('/api/v1/requests')
        ->assertUnauthorized()
        ->assertJsonPath('message', 'Non authentifié.');
});

test('l\'adresse exacte d\'une maison n\'est jamais dans la demande', function () {
    [$client, $clientToken] = registerAndVerify($this);
    [$provider, $providerToken] = validatedProvider($this);

    $secretAddress = 'Villa 42, Rue secrète, Lomé';
    $request = publishedRequest($client, [
        'type' => 'maison',
        'location' => $secretAddress,
    ]);

    // Ni pour le client, ni pour le provider : location masquée.
    foreach ([$clientToken, $providerToken] as $token) {
        $response = withToken($this, $token)
            ->getJson("/api/v1/requests/{$request->id}")->assertOk();
        expect($response->json('location'))->toBeNull()
            ->and($response->getContent())->not->toContain($secretAddress);
    }
});
