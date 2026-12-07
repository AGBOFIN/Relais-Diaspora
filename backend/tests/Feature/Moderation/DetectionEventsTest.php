<?php

use App\Modules\Identity\Domain\Enums\UserStatus;
use App\Modules\Moderation\Infrastructure\Models\Alert;
use App\Modules\Moderation\Infrastructure\Models\DetectionEvent;
use App\Modules\Requests\Infrastructure\Models\Request as ServiceRequest;
use App\Shared\Support\Settings;

/*
|--------------------------------------------------------------------------
| Détection de contacts LOT 4B : journal, fragmentation, récidive,
| application à tous les textes saisis, throttle du chat.
|--------------------------------------------------------------------------
*/

test('chaque inspection est journalisée dans detection_events (hash, jamais le brut)', function () {
    [$client, $clientToken, , , $mission] = demoMission($this);
    $body = 'Appelez-moi au +228 90 12 34 56 stp';

    withToken($this, $clientToken)
        ->postJson("/api/v1/missions/{$mission->id}/messages", ['body' => $body])
        ->assertCreated()->assertJsonPath('masked', true);

    $event = DetectionEvent::sole();
    expect($event->user_id)->toBe($client->id)
        ->and($event->mission_id)->toBe($mission->id)
        ->and($event->source)->toBe('chat')
        ->and($event->decision)->toBe('masked')
        ->and($event->score)->toBeGreaterThan(0)
        ->and($event->rule_hits)->toContain('phone')
        // SHA-256 du texte brut — le brut n'est stocké nulle part.
        ->and($event->raw_hash)->toBe(hash('sha256', $body))
        ->and($event->normalized)->not->toBe($body);
});

test('un numéro fragmenté sur plusieurs messages est détecté par la fenêtre', function () {
    [$client, $clientToken, , , $mission] = demoMission($this);
    $url = "/api/v1/missions/{$mission->id}/messages";

    // Fragment 1 : 4 chiffres → propre, conservé tel quel.
    withToken($this, $clientToken)
        ->postJson($url, ['body' => 'mon numéro commence par 90 12'])
        ->assertCreated()->assertJsonPath('masked', false);

    // Fragment 2 : la fenêtre (5 derniers msgs) reconstitue 8 chiffres.
    withToken($this, $clientToken)
        ->postJson($url, ['body' => '34 56, note bien'])
        ->assertCreated()->assertJsonPath('masked', true);
});

test('récidive : 3 détections en 7 jours → compte restreint + alerte repeated_detection', function () {
    [$client, $clientToken, , , $mission] = demoMission($this);
    $url = "/api/v1/missions/{$mission->id}/messages";

    foreach (range(1, 3) as $i) {
        withToken($this, $clientToken)
            ->postJson($url, ['body' => "essai {$i} : 90 12 34 5{$i}"])
            ->assertCreated();
    }

    expect(DetectionEvent::where('user_id', $client->id)->where('decision', '!=', 'clean')->count())->toBe(3);

    $client->refresh();
    expect($client->status)->toBe(UserStatus::Restricted);

    $alert = Alert::where('kind', 'repeated_detection')->sole();
    expect($alert->user_id)->toBe($client->id)->and($alert->status)->toBe('open');
});

test('les seuils de récidive sont paramétrables via settings', function () {
    Settings::set('detection.recidive_threshold', '2');

    [$client, $clientToken, , , $mission] = demoMission($this);
    $url = "/api/v1/missions/{$mission->id}/messages";

    foreach (range(1, 2) as $i) {
        withToken($this, $clientToken)
            ->postJson($url, ['body' => "num {$i} : 90 12 34 5{$i}"])
            ->assertCreated();
    }

    expect($client->fresh()->status)->toBe(UserStatus::Restricted);
});

test('description de demande avec coordonnées → 422 ; contact responsable → 201 + alerte', function () {
    [$client, $clientToken] = registerAndVerify($this, ['email' => 'det@demo.test']);

    // Téléphone dans la description → refusé.
    withToken($this, $clientToken)
        ->postJson('/api/v1/requests', requestPayload('course', [
            'description' => 'Appelez-moi au +228 90 12 34 56 pour confirmer',
        ]))->assertUnprocessable();

    // Demande de contact responsable → acceptée mais signalée.
    withToken($this, $clientToken)
        ->postJson('/api/v1/requests', requestPayload('service', [
            'description' => 'Donne-moi le numéro du responsable pour convenir du RDV',
        ]))->assertCreated();

    expect(Alert::where('kind', 'masked_message')->exists())->toBeTrue();
    expect(DetectionEvent::where('source', 'request')->count())->toBeGreaterThan(0);
});

test('note d\'offre et commentaire d\'avis avec coordonnées → 422', function () {
    [$client, $clientToken, $provider, $providerToken, $mission] = demoMission($this, [
        'status' => 'confirmee',
    ]);

    // Offre avec e-mail dans la note → 422 (demande encore ouverte ? non :
    // la mission existe déjà → on teste via une NOUVELLE demande publiée).
    $request = ServiceRequest::create([
        'client_id' => $client->id, 'type' => 'service', 'title' => 'Test offre',
        'status' => 'published',
    ]);

    withToken($this, $providerToken)
        ->postJson("/api/v1/requests/{$request->id}/offers", [
            'price_xof' => 5000, 'delay_hours' => 24,
            'note' => 'Écris-moi à kofi@exemple.com pour plus de détails',
        ])->assertUnprocessable();

    // Avis avec téléphone → 422.
    withToken($this, $clientToken)
        ->postJson("/api/v1/missions/{$mission->id}/review", [
            'rating' => 5, 'comment' => 'Super, rappelle-moi au 90 12 34 56',
        ])->assertUnprocessable();
});

test('ville de profil avec coordonnées → 422', function () {
    [$provider, $providerToken] = validatedProvider($this, ['email' => 'ville@demo.test']);

    withToken($this, $providerToken)
        ->post('/api/v1/providers/me/profile', [
            'kind' => 'livreur',
            'city' => 'Lomé, appelez-moi au 90 12 34 56',
            'fictive_doc' => fakeImage('piece.png'),
        ])->assertUnprocessable();
});

test('le chat est limité en débit par utilisateur (429 au-delà du seuil)', function () {
    [$client, $clientToken, , , $mission] = demoMission($this);
    $url = "/api/v1/missions/{$mission->id}/messages";

    // throttle:chat = 30/min par utilisateur+IP.
    for ($i = 1; $i <= 30; $i++) {
        withToken($this, $clientToken)
            ->postJson($url, ['body' => "msg {$i}"])
            ->assertCreated();
    }

    withToken($this, $clientToken)
        ->postJson($url, ['body' => 'msg 31'])
        ->assertStatus(429);
});
