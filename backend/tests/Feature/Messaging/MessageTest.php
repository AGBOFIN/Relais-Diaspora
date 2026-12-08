<?php

use App\Modules\Messaging\Infrastructure\Models\Message;
use App\Modules\Moderation\Infrastructure\Models\Alert;

/*
|--------------------------------------------------------------------------
| Messages de mission : échange, masquage contacts, alertes
|--------------------------------------------------------------------------
*/

test('les participants échangent des messages (201) et les relisent', function () {
    [$client, $clientToken, $provider, $providerToken, $mission] = demoMission($this);

    withToken($this, $clientToken)
        ->postJson("/api/v1/missions/{$mission->id}/messages", ['body' => 'Bonjour, c\'est prêt ?'])
        ->assertCreated()
        ->assertJsonPath('is_mine', true)
        ->assertJsonPath('masked', false)
        ->assertJsonPath('sender_pseudonym', $client->pseudonym);

    withToken($this, $providerToken)
        ->postJson("/api/v1/missions/{$mission->id}/messages", ['body' => 'Oui, j\'arrive.'])
        ->assertCreated();

    // Historique : 2 messages, is_mine calculé par lecteur.
    $history = withToken($this, $clientToken)
        ->getJson("/api/v1/missions/{$mission->id}/messages")
        ->assertOk();

    $messages = collect($history->json('data'));
    expect($messages)->toHaveCount(2)
        ->and($messages->pluck('is_mine')->all())->toBe([true, false]);

    // Côté provider, is_mine inversé.
    $history = withToken($this, $providerToken)
        ->getJson("/api/v1/missions/{$mission->id}/messages")->assertOk();
    expect(collect($history->json('data'))->pluck('is_mine')->all())->toBe([false, true]);
});

test('un message avec coordonnées est masqué et signalé', function () {
    [$client, $clientToken, $provider, $providerToken, $mission] = demoMission($this);

    $response = withToken($this, $clientToken)
        ->postJson("/api/v1/missions/{$mission->id}/messages", [
            'body' => 'Appelez-moi au +228 90 12 34 56 pour discuter',
        ])
        ->assertCreated()
        ->assertJsonPath('masked', true)
        ->assertJsonPath('body', 'Les coordonnées ne sont pas autorisées sur la plateforme');

    // Le texte d'origine n'est JAMAIS stocké.
    $stored = Message::sole();
    expect($stored->body)->not->toContain('90 12 34 56')
        ->and($stored->masked)->toBeTrue();

    // Une alerte de modération a été ouverte.
    $alert = Alert::sole();
    expect($alert->kind)->toBe('blocked_message')
        ->and($alert->status)->toBe('open')
        ->and($alert->mission_id)->toBe($mission->id);
});

test('droits : tiers → 403, corps invalide → 422', function () {
    [$client, $clientToken, $provider, $providerToken, $mission] = demoMission($this);
    [$other, $otherToken] = makeUser(['email' => 'msg@demo.test']);

    // Tiers ne peut ni lire ni écrire.
    withToken($this, $otherToken)
        ->getJson("/api/v1/missions/{$mission->id}/messages")
        ->assertForbidden();
    withToken($this, $otherToken)
        ->postJson("/api/v1/missions/{$mission->id}/messages", ['body' => 'salut'])
        ->assertForbidden();

    // Corps vide / trop long → 422.
    withToken($this, $clientToken)
        ->postJson("/api/v1/missions/{$mission->id}/messages", ['body' => ''])
        ->assertUnprocessable();
    withToken($this, $clientToken)
        ->postJson("/api/v1/missions/{$mission->id}/messages", ['body' => str_repeat('a', 2001)])
        ->assertUnprocessable();
});
