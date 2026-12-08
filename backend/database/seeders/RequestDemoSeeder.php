<?php

namespace Database\Seeders;

use App\Modules\Identity\Domain\Enums\ProviderProfileStatus;
use App\Modules\Identity\Infrastructure\Models\ProviderProfile;
use App\Modules\Identity\Infrastructure\Models\User;
use App\Modules\Messaging\Infrastructure\Models\Message;
use App\Modules\Payment\Infrastructure\Models\Payment;
use App\Modules\Requests\Domain\Enums\MissionStatus;
use App\Modules\Requests\Domain\Enums\MissionStepKind;
use App\Modules\Requests\Domain\Enums\OfferStatus;
use App\Modules\Requests\Domain\Enums\RequestStatus;
use App\Modules\Requests\Domain\Enums\RequestType;
use App\Modules\Requests\Infrastructure\Models\Mission;
use App\Modules\Requests\Infrastructure\Models\Offer;
use App\Modules\Requests\Infrastructure\Models\Request;
use Illuminate\Database\Seeder;

/**
 * Données de démonstration du module Requests — calquées sur les mocks
 * MSW (frontend/src/mocks/db.ts) : une demande de chaque type, des
 * offres sur la course, et une mission « en cours » pour la frise.
 *
 * Kofi et Mariam reçoivent un profil intervenant VALIDÉ (requis par le
 * middleware provider.validated pour déposer des offres).
 */
class RequestDemoSeeder extends Seeder
{
    public function run(): void
    {
        $client = User::where('email', 'client@demo.test')->sole();
        $kofi = User::where('email', 'livreur@demo.test')->sole();
        $mariam = User::where('email', 'prestataire@demo.test')->sole();

        // Profils validés pour les deux intervenants démo.
        foreach ([[$kofi, 'livreur'], [$mariam, 'prestataire']] as [$user, $kind]) {
            ProviderProfile::updateOrCreate(
                ['user_id' => $user->id],
                [
                    'kind' => $kind,
                    'city' => 'Lomé',
                    'fictive_doc_path' => null,
                    'status' => ProviderProfileStatus::Validated,
                    'validated_at' => now(),
                ],
            );
        }

        // --- Une demande de chaque type (toutes publiées) ---
        $reqCourse = $this->makeRequest($client, [
            'type' => RequestType::Course,
            'title' => 'Courses au marché',
            'description' => 'Liste de courses à faire au marché de Bè, Lomé.',
            'budget_cap_xof' => 15000,
            'location' => 'Marché de Bè, Lomé',
            'deadline_at' => now()->addDay(),
            'details' => ['receipt_required' => true],
            'items' => [
                ['label' => 'Riz 5 kg', 'quantity' => 1],
                ['label' => 'Huile', 'quantity' => 2],
                ['label' => 'Tomate', 'quantity' => 1],
            ],
        ]);

        $reqService = $this->makeRequest($client, [
            'type' => RequestType::Service,
            'title' => 'Plomberie — fuite évier',
            'description' => "Fuite sous l'évier de la cuisine, besoin d'un plombier.",
            'budget_cap_xof' => 20000,
            'location' => 'Cococodji, Lomé',
            'deadline_at' => now()->addDays(2),
            'details' => [
                'category' => 'plomberie',
                'appointment_at' => now()->addDay()->toISOString(),
                'report_expected' => true,
            ],
        ]);

        $reqMaison = $this->makeRequest($client, [
            'type' => RequestType::Maison,
            'title' => 'Garde de maison pendant absence',
            'description' => 'Maison à surveiller pendant 2 semaines, jardin + courriers.',
            'budget_cap_xof' => 30000,
            'location' => 'Rue de la Paix 12, Hôpital, Lomé', // masquée dans Request, révélée via Mission.address
            'deadline_at' => now()->addDays(14),
            'details' => [
                'period_start' => now()->addDays(2)->toISOString(),
                'period_end' => now()->addDays(16)->toISOString(),
                'tasks' => ['Arroser le jardin', 'Relever le courrier'],
                'report_with_photos' => true,
            ],
        ]);

        $reqConso = $this->makeRequest($client, [
            'type' => RequestType::Construction,
            'title' => 'Rénovation chambre',
            'description' => 'Peinture et carrelage, devis par jalons.',
            'budget_cap_xof' => 150000,
            'location' => 'Agoè, Lomé',
            'deadline_at' => now()->addDays(30),
            'details' => [
                'milestones' => [
                    ['label' => 'Préparation', 'amount_xof' => 40000],
                    ['label' => 'Peinture', 'amount_xof' => 60000],
                    ['label' => 'Carrelage', 'amount_xof' => 50000],
                ],
                'photos_dated' => true,
            ],
        ]);

        // --- Offres sur la course (comme le mock : Kofi et Mariam) ---
        Offer::updateOrCreate(
            ['request_id' => $reqCourse->id, 'provider_id' => $kofi->id],
            ['price_xof' => 12000, 'delay_hours' => 6, 'status' => OfferStatus::Proposed],
        );
        Offer::updateOrCreate(
            ['request_id' => $reqCourse->id, 'provider_id' => $mariam->id],
            ['price_xof' => 13500, 'delay_hours' => 4, 'status' => OfferStatus::Proposed],
        );

        // --- Une mission « en cours » pour illustrer la frise ---
        $reqDone = $this->makeRequest($client, [
            'type' => RequestType::Course,
            'title' => 'Courses pharmacie',
            'description' => 'Acheter des médicaments sur ordonnance (photo fournie).',
            'budget_cap_xof' => 8000,
            'location' => 'Pharmacie du centre, Lomé',
            'deadline_at' => now()->subDay(),
            'status' => RequestStatus::InProgress,
            'details' => ['receipt_required' => true],
            'items' => [['label' => 'Ordonnance', 'quantity' => 1]],
        ]);

        $offerDone = Offer::updateOrCreate(
            ['request_id' => $reqDone->id, 'provider_id' => $kofi->id],
            ['price_xof' => 7500, 'delay_hours' => 3, 'status' => OfferStatus::Chosen],
        );

        $mission = Mission::updateOrCreate(
            ['request_id' => $reqDone->id],
            [
                'client_id' => $client->id,
                'provider_id' => $kofi->id,
                'offer_id' => $offerDone->id,
                'status' => MissionStatus::EnCours,
                'title' => $reqDone->title,
                'type' => RequestType::Course,
                'price_xof' => 7500,
            ],
        );

        foreach ([
            [MissionStepKind::Published, 'Demande publiée'],
            [MissionStepKind::Attributed, 'Offre de Kofi acceptée'],
            [MissionStepKind::InProgress, 'Mission démarrée'],
        ] as [$kind, $note]) {
            $mission->steps()->firstOrCreate(['kind' => $kind], ['note' => $note]);
        }

        // Paiement séquestre de la mission démo + quelques messages,
        // pour illustrer les écrans paiement et discussion du frontend.
        Payment::updateOrCreate(
            ['mission_id' => $mission->id],
            [
                'amount_xof' => 7500,
                'state' => 'sequestre',
                'reference' => 'PAY-DEMO0001',
                'idempotency_key' => 'demo-seed-payment-0001',
                'remise_otp' => '000000',
                'reception_otp' => '000000',
                'timeline' => [
                    ['state' => 'initie', 'at' => $mission->created_at?->toISOString()],
                    ['state' => 'sequestre', 'at' => $mission->created_at?->toISOString()],
                ],
            ],
        );

        Message::firstOrCreate(
            ['mission_id' => $mission->id, 'sender_id' => $client->id],
            ['body' => 'Bonjour, les médicaments sont prêts à être achetés.', 'masked' => false],
        );
        Message::firstOrCreate(
            ['mission_id' => $mission->id, 'sender_id' => $kofi->id],
            ['body' => 'Parfait, je passe à la pharmacie dans 20 minutes.', 'masked' => false],
        );
    }

    /**
     * Crée une demande de démo (idempotent via titre+client).
     *
     * @param  array<string, mixed>  $attributes
     */
    private function makeRequest(User $client, array $attributes): Request
    {
        $items = $attributes['items'] ?? [];
        unset($attributes['items']);

        $request = Request::updateOrCreate(
            ['client_id' => $client->id, 'title' => $attributes['title']],
            $attributes,
        );

        $request->items()->delete();
        foreach ($items as $item) {
            $request->items()->create($item);
        }

        return $request;
    }
}
