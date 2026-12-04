<?php

use App\Modules\Requests\Infrastructure\Models\Mission;
use App\Modules\Requests\Infrastructure\Models\Offer;
use Tests\TestCase;

/*
|--------------------------------------------------------------------------
| GET /missions + GET /missions/{id} — périmètre et confidentialité
|--------------------------------------------------------------------------
*/

function demoMission(TestCase $test): array
{
    [$client, $clientToken] = registerAndVerify($test, ['email' => 'mc@demo.test']);
    [$provider, $providerToken] = validatedProvider($test, [
        'pseudonym' => 'Kofi', 'email' => 'mp@demo.test',
    ]);
    [$other] = makeUser(['email' => 'mo@demo.test']);

    $request = publishedRequest($client, [
        'title' => 'Mission test', 'location' => 'Adresse X',
    ]);
    $offer = Offer::create([
        'request_id' => $request->id, 'provider_id' => $provider->id,
        'price_xof' => 9000, 'delay_hours' => 5, 'status' => 'proposed',
    ]);

    withToken($test, $clientToken)
        ->postJson("/api/v1/requests/{$request->id}/choose-offer", ['offer_id' => $offer->id])
        ->assertOk();

    $mission = Mission::where('request_id', $request->id)->sole();

    return [$client, $clientToken, $provider, $providerToken, $other, $mission];
}

test('GET /missions : chacun voit ses missions dans sa casquette', function () {
    [$client, $clientToken, $provider, $providerToken, $other, $mission] = demoMission($this);

    // Client : la mission avec my_role=client, contrepartie = provider.
    $response = withToken($this, $clientToken)->getJson('/api/v1/missions')->assertOk();
    $missions = collect($response->json('data'));
    expect($missions)->toHaveCount(1)
        ->and($missions->first()['id'])->toBe($mission->id)
        ->and($missions->first()['my_role'])->toBe('client')
        ->and($missions->first()['counterparty_pseudonym'])->toBe('Kofi');

    // Provider : même mission, my_role=provider, contrepartie = client.
    $response = withToken($this, $providerToken)->getJson('/api/v1/missions')->assertOk();
    $m = $response->json('data.0');
    expect($m['my_role'])->toBe('provider')
        ->and($m['counterparty_pseudonym'])->toBe($client->pseudonym);

    // Tiers : aucune mission.
    withToken($this, $other->createToken('t')->plainTextToken)
        ->getJson('/api/v1/missions')
        ->assertOk()
        ->assertJsonCount(0, 'data');
});

test('GET /missions/{id} : détail avec frise ; 403 pour un tiers', function () {
    [$client, $clientToken, $provider, $providerToken, $other, $mission] = demoMission($this);

    // Détail client : steps présentes (published + attributed).
    $response = withToken($this, $clientToken)
        ->getJson("/api/v1/missions/{$mission->id}")
        ->assertOk()
        ->assertJsonPath('status', 'attribuee')
        ->assertJsonStructure(['steps', 'proofs', 'payment_state']);
    expect($response->json('steps'))->toHaveCount(2)
        ->and($response->json('payment_state'))->toBeNull()
        ->and($response->json('proofs'))->toBe([]);

    // Détail provider : autorisé aussi.
    withToken($this, $providerToken)
        ->getJson("/api/v1/missions/{$mission->id}")->assertOk();

    // Tiers → 403.
    withToken($this, $other->createToken('t')->plainTextToken)
        ->getJson("/api/v1/missions/{$mission->id}")->assertForbidden();
});

test('adresse de maison révélée dans la mission, jamais ailleurs', function () {
    [$client, $clientToken] = registerAndVerify($this, ['email' => 'maison@demo.test']);
    [$provider, $providerToken] = validatedProvider($this);

    $address = 'Villa 42, Rue secrète, Lomé';
    $request = publishedRequest($client, [
        'type' => 'maison', 'location' => $address,
    ]);
    $offer = Offer::create([
        'request_id' => $request->id, 'provider_id' => $provider->id,
        'price_xof' => 30000, 'delay_hours' => 24, 'status' => 'proposed',
    ]);
    withToken($this, $clientToken)
        ->postJson("/api/v1/requests/{$request->id}/choose-offer", ['offer_id' => $offer->id])
        ->assertOk();

    $mission = Mission::where('request_id', $request->id)->sole();

    // Après attribution : l'adresse apparaît dans Mission.address…
    $response = withToken($this, $providerToken)
        ->getJson("/api/v1/missions/{$mission->id}")->assertOk();
    expect($response->json('address'))->toBe($address);

    // …mais toujours pas dans GET /requests/{id}.
    withToken($this, $clientToken)
        ->getJson("/api/v1/requests/{$request->id}")
        ->assertOk()
        ->assertJsonPath('location', null);
});
