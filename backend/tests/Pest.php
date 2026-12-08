<?php

use App\Modules\Identity\Domain\Enums\ProviderProfileStatus;
use App\Modules\Identity\Infrastructure\Models\ProviderProfile;
use App\Modules\Identity\Infrastructure\Models\User;
use App\Modules\Requests\Domain\Enums\RequestType;
use App\Modules\Requests\Infrastructure\Models\Mission;
use App\Modules\Requests\Infrastructure\Models\Offer;
use App\Modules\Requests\Infrastructure\Models\Request;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Str;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

/*
|--------------------------------------------------------------------------
| Test Case
|--------------------------------------------------------------------------
|
| The closure you provide to your test functions is always bound to a specific PHPUnit test
| case class. By default, that class is "PHPUnit\Framework\TestCase". Of course, you may
| need to change it using the "pest()" function to bind different classes or traits.
|
*/

pest()->extend(TestCase::class)
    ->use(RefreshDatabase::class)
    ->in('Feature');

/*
|--------------------------------------------------------------------------
| Expectations
|--------------------------------------------------------------------------
|
| When you're writing tests, you often need to check that values meet certain conditions. The
| "expect()" function gives you access to a set of "expectations" methods that you can use
| to assert different things. Of course, you may extend the Expectation API at any time.
|
*/

expect()->extend('toBeOne', function () {
    return $this->toBe(1);
});

/*
|--------------------------------------------------------------------------
| Functions
|--------------------------------------------------------------------------
|
| While Pest is very powerful out-of-the-box, you may have some testing code specific to your
| project that you don't want to repeat in every file. Here you can also expose helpers as
| global functions to help you to reduce the number of lines of code in your test files.
|
*/

function something()
{
    // ..
}

/*
|--------------------------------------------------------------------------
| Helpers de test (LOT 1 — Identity)
|--------------------------------------------------------------------------
*/

/** Crée un utilisateur de test avec un vrai jeton Sanctum. */
function makeUser(array $attributes = []): array
{
    $user = User::factory()->create($attributes);

    return [$user, $user->createToken('test')->plainTextToken];
}

/** En-têtes Authorization pour un utilisateur existant. */
function authHeaders(User $user): array
{
    return ['Authorization' => 'Bearer '.$user->createToken('test')->plainTextToken];
}

/**
 * Pose un jeton Bearer en oubliant les guards déjà résolus : en test, la
 * même application est réutilisée entre requêtes et le guard Sanctum
 * met l'utilisateur en cache — sans ça, un changement de jeton ne serait
 * pas pris en compte (faux positifs 401/403).
 */
function withToken(TestCase $test, string $token): TestCase
{
    app('auth')->forgetGuards();

    return $test->withHeader('Authorization', 'Bearer '.$token);
}

/** Payload d'inscription valide (surchargeable). */
function registerPayload(array $overrides = []): array
{
    return array_merge([
        'pseudonym' => 'TestUser',
        'email' => 'testuser@demo.test',
        'phone' => null,
        'password' => 'MotDePasse#2026',
        'password_confirmation' => 'MotDePasse#2026',
        'consent' => true,
        'role_hint' => 'client',
    ], $overrides);
}

/** Inscrit puis vérifie l'OTP : retourne [user, token]. */
function registerAndVerify(TestCase $test, array $overrides = []): array
{
    $payload = registerPayload($overrides);

    $challengeId = $test->postJson('/api/v1/auth/register', $payload)
        ->assertCreated()
        ->json('challenge_id');

    $response = $test->postJson('/api/v1/auth/otp/verify', [
        'challenge_id' => $challengeId,
        'code' => '000000',
    ])->assertOk();

    return [User::findOrFail($response->json('user.id')), $response->json('token')];
}

/*
|--------------------------------------------------------------------------
| Helpers module Requests (LOT 2)
|--------------------------------------------------------------------------
*/

/** Crée un intervenant avec profil VALIDÉ (peut déposer des offres). */
function validatedProvider(TestCase $test, array $attributes = []): array
{
    [$user, $token] = makeUser(array_merge([
        'role' => 'provider',
        'status' => 'active',
    ], $attributes));

    ProviderProfile::create([
        'user_id' => $user->id,
        'kind' => 'prestataire',
        'status' => ProviderProfileStatus::Validated,
        'validated_at' => now(),
    ]);

    return [$user, $token];
}

/** Crée une demande publiée directement en base. */
function publishedRequest(User $client, array $overrides = []): Request
{
    return Request::create(array_merge([
        'client_id' => $client->id,
        'type' => RequestType::Course,
        'title' => 'Courses test',
        'status' => 'published',
        'details' => null,
    ], $overrides));
}

/** Corps JSON valide de création de demande (par type). */
function requestPayload(string $type = 'course', array $overrides = []): array
{
    $details = match ($type) {
        'course' => [
            'items' => [['label' => 'Riz', 'quantity' => 2]],
            'receipt_required' => true,
        ],
        'service' => [
            'category' => 'plomberie',
            'appointment_at' => now()->addDay()->toISOString(),
            'report_expected' => true,
        ],
        'maison' => [
            'period_start' => now()->addDays(2)->toISOString(),
            'period_end' => now()->addDays(16)->toISOString(),
            'tasks' => ['Arroser'],
            'report_with_photos' => true,
        ],
        'construction' => [
            'milestones' => [['label' => 'Gros œuvre', 'amount_xof' => 50000]],
            'photos_dated' => true,
        ],
        default => [],
    };

    return array_merge([
        'type' => $type,
        'title' => 'Demande de test',
        'description' => 'Description de test',
        'budget_cap_xof' => 10000,
        'location' => 'Lomé',
        'deadline_at' => now()->addDays(3)->toISOString(),
        'details' => $details,
    ], $overrides);
}

/*
|--------------------------------------------------------------------------
| Helpers cycle de vie mission (LOT 3)
|--------------------------------------------------------------------------
*/

/**
 * Mission « attribuée » complète : client + provider validé + offre
 * choisie via l'API réelle. Retourne
 * [client, clientToken, provider, providerToken, mission].
 */
function demoMission(TestCase $test, array $missionOverrides = []): array
{
    [$client, $clientToken] = registerAndVerify($test, ['email' => 'mc@demo.test']);
    [$provider, $providerToken] = validatedProvider($test, [
        'pseudonym' => 'Kofi', 'email' => 'mp@demo.test',
    ]);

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
    if ($missionOverrides !== []) {
        $mission->forceFill($missionOverrides)->save();
    }

    return [$client, $clientToken, $provider, $providerToken, $mission];
}

/** PNG 1×1 valide (base64) — évite l'extension GD pour les faux uploads. */
const TINY_PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

/** Upload multipart factice (vrai PNG, nom libre). */
function fakeImage(string $name = 'piece.png'): UploadedFile
{
    return UploadedFile::fake()
        ->createWithContent($name, base64_decode(TINY_PNG));
}

/*
|--------------------------------------------------------------------------
| Helpers paiement (LOT 4A)
|--------------------------------------------------------------------------
*/

/**
 * Simule un webhook PSP signé : HMAC-SHA256 du corps + horodatage.
 * $signature permet d'envoyer une signature volontairement invalide.
 */
function pspWebhook(
    TestCase $test,
    array $event,
    ?string $signature = null,
    ?int $timestamp = null,
): TestResponse {
    $body = json_encode($event);
    $ts = $timestamp ?? now()->getTimestampMs();
    $sig = $signature ?? hash_hmac(
        'sha256',
        $body,
        (string) config('services.psp.webhook_secret'),
    );

    return $test->call('POST', '/api/v1/webhooks/psp', [], [], [], [
        'CONTENT_TYPE' => 'application/json',
        'HTTP_X_PSP_SIGNATURE' => $sig,
        'HTTP_X_PSP_TIMESTAMP' => (string) $ts,
    ], $body);
}

/**
 * Fait passer un paiement de `attente_fonds` à `sequestre` via un
 * webhook PSP « succeeded » (chemin réel, signature valide).
 */
function escrowPayment(TestCase $test, string $paymentId): void
{
    pspWebhook($test, [
        'id' => 'evt-'.Str::random(12),
        'payment_id' => $paymentId,
        'status' => 'succeeded',
    ])->assertOk()->assertJsonPath('status', 'processed');
}

/**
 * Cycle complet jusqu'au séquestre : POST /payments (PSP mocké par
 * Http::fake) puis webhook de succès. Retourne l'id du paiement.
 */
function escrowedPayment(TestCase $test, string $clientToken, string $missionId): string
{
    $paymentId = withToken($test, $clientToken)
        ->withHeader('Idempotency-Key', 'escrow-'.Str::random(10))
        ->postJson('/api/v1/payments', ['mission_id' => $missionId])
        ->assertCreated()
        ->json('id');

    escrowPayment($test, $paymentId);

    return $paymentId;
}
