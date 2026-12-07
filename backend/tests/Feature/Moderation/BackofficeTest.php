<?php

use App\Modules\Identity\Infrastructure\Models\PushSubscription;

/*
|--------------------------------------------------------------------------
| Back-office : alertes, utilisateurs, push subscriptions
|--------------------------------------------------------------------------
*/

test('GET /manager/alerts : réservé manager/admin', function () {
    [$client, $clientToken] = registerAndVerify($this, ['email' => 'al@demo.test']);
    [$manager, $managerToken] = makeUser(['role' => 'manager', 'status' => 'active', 'email' => 'alm@demo.test']);

    withToken($this, $clientToken)
        ->getJson('/api/v1/manager/alerts')
        ->assertForbidden();

    withToken($this, $managerToken)
        ->getJson('/api/v1/manager/alerts')
        ->assertOk()
        ->assertJsonStructure(['data']);
});

test('GET /manager/users : administrateur uniquement', function () {
    [$admin, $adminToken] = makeUser(['role' => 'admin', 'status' => 'active', 'email' => 'adm@demo.test']);
    [$manager, $managerToken] = makeUser(['role' => 'manager', 'status' => 'active', 'email' => 'mgr2@demo.test']);

    // Admin → 200 liste d'utilisateurs (pseudonymes, jamais d'emails).
    $response = withToken($this, $adminToken)
        ->getJson('/api/v1/manager/users')
        ->assertOk();
    expect($response->getContent())->not->toContain('@demo.test');

    // Manager → 403 (réservé admin).
    withToken($this, $managerToken)
        ->getJson('/api/v1/manager/users')
        ->assertForbidden();
});

test('POST /push/subscriptions : enregistre l\'abonnement (201)', function () {
    [$user, $token] = makeUser(['email' => 'push@demo.test']);

    withToken($this, $token)
        ->postJson('/api/v1/push/subscriptions', [
            'endpoint' => 'https://push.example.com/sub/abc123',
            'keys' => ['p256dh' => 'BNcRd...', 'auth' => 'auth-secret'],
        ])
        ->assertCreated()
        ->assertJsonPath('message', 'Abonnement enregistré.');

    expect(PushSubscription::count())->toBe(1);

    // Payload invalide → 422.
    withToken($this, $token)
        ->postJson('/api/v1/push/subscriptions', ['endpoint' => 'pas-une-url'])
        ->assertUnprocessable();
});
