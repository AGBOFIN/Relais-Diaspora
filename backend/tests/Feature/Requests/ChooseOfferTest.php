<?php

use App\Modules\Requests\Infrastructure\Models\Mission;
use App\Modules\Requests\Infrastructure\Models\Offer;
use Illuminate\Support\Str;

/*
|--------------------------------------------------------------------------
| POST /requests/{id}/choose-offer — attribution → mission
|--------------------------------------------------------------------------
*/

test('le client choisit une offre : mission attribuée, offre choisie, demande clôturée', function () {
    [$client, $clientToken] = registerAndVerify($this);
    [$kofi, $kofiToken] = validatedProvider($this, ['pseudonym' => 'Kofi']);
    [$mariam] = validatedProvider($this, ['pseudonym' => 'Mariam']);

    $request = publishedRequest($client);
    $offerKofi = Offer::create([
        'request_id' => $request->id, 'provider_id' => $kofi->id,
        'price_xof' => 12000, 'delay_hours' => 6, 'status' => 'proposed',
    ]);
    $offerMariam = Offer::create([
        'request_id' => $request->id, 'provider_id' => $mariam->id,
        'price_xof' => 13500, 'delay_hours' => 4, 'status' => 'proposed',
    ]);

    $response = withToken($this, $clientToken)
        ->postJson("/api/v1/requests/{$request->id}/choose-offer", [
            'offer_id' => $offerKofi->id,
        ])
        ->assertOk()
        ->assertJsonPath('status', 'attribuee')
        ->assertJsonPath('my_role', 'client')
        ->assertJsonPath('counterparty_pseudonym', 'Kofi')
        ->assertJsonPath('price_xof', 12000)
        ->assertJsonPath('type', 'course')
        ->assertJsonPath('title', 'Courses test');

    // Effets de bord : offre choisie, autre rejetée, demande attribuée.
    expect($offerKofi->fresh()->status->value)->toBe('chosen')
        ->and($offerMariam->fresh()->status->value)->toBe('rejected')
        ->and($request->fresh()->status->value)->toBe('attributed');

    // Une mission avec sa frise initiale existe.
    $mission = Mission::where('request_id', $request->id)->sole();
    expect($mission->status->value)->toBe('attribuee')
        ->and($mission->provider_id)->toBe($kofi->id)
        ->and($mission->steps)->toHaveCount(2);
});

test('seul le propriétaire choisit une offre (403)', function () {
    [$client] = makeUser();
    [$otherClient, $otherToken] = makeUser(['email' => 'autre@demo.test']);
    [$provider] = validatedProvider($this);

    $request = publishedRequest($client);
    $offer = Offer::create([
        'request_id' => $request->id, 'provider_id' => $provider->id,
        'price_xof' => 5000, 'delay_hours' => 2, 'status' => 'proposed',
    ]);

    withToken($this, $otherToken)
        ->postJson("/api/v1/requests/{$request->id}/choose-offer", [
            'offer_id' => $offer->id,
        ])->assertForbidden();
});

test('offre d\'une autre demande ou inexistante → 404 ; déjà attribuée → 409', function () {
    [$client, $clientToken] = registerAndVerify($this);
    [$provider] = validatedProvider($this);
    [$otherClient] = makeUser(['email' => 'x@demo.test']);

    $request = publishedRequest($client);
    $otherRequest = publishedRequest($otherClient, ['title' => 'Autre demande']);

    $foreignOffer = Offer::create([
        'request_id' => $otherRequest->id, 'provider_id' => $provider->id,
        'price_xof' => 5000, 'delay_hours' => 2, 'status' => 'proposed',
    ]);

    // Offre appartenant à une autre demande → 404.
    withToken($this, $clientToken)
        ->postJson("/api/v1/requests/{$request->id}/choose-offer", [
            'offer_id' => $foreignOffer->id,
        ])->assertNotFound();

    // Demande inconnue → 404 (liaison de route).
    withToken($this, $clientToken)
        ->postJson('/api/v1/requests/'.Str::uuid().'/choose-offer', [
            'offer_id' => $foreignOffer->id,
        ])->assertNotFound();

    // Attribution normale puis seconde tentative → 409.
    $offer = Offer::create([
        'request_id' => $request->id, 'provider_id' => $provider->id,
        'price_xof' => 7000, 'delay_hours' => 3, 'status' => 'proposed',
    ]);
    withToken($this, $clientToken)
        ->postJson("/api/v1/requests/{$request->id}/choose-offer", ['offer_id' => $offer->id])
        ->assertOk();

    // Une autre offre ne peut plus être choisie (demande attribuée → 409).
    [$provider2] = validatedProvider($this, ['email' => 'p2@demo.test']);
    $offer2 = Offer::create([
        'request_id' => $request->id, 'provider_id' => $provider2->id,
        'price_xof' => 8000, 'delay_hours' => 2, 'status' => 'proposed',
    ]);
    withToken($this, $clientToken)
        ->postJson("/api/v1/requests/{$request->id}/choose-offer", ['offer_id' => $offer2->id])
        ->assertStatus(409);
});
