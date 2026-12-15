<?php

namespace App\Modules\Requests\Presentation\Http\Controllers;

use App\Events\MissionUpdated;
use App\Modules\Identity\Application\Actions\NotifyUser;
use App\Modules\Requests\Application\Actions\ChooseOffer;
use App\Modules\Requests\Application\Actions\SubmitOffer;
use App\Modules\Requests\Infrastructure\Models\Offer;
use App\Modules\Requests\Infrastructure\Models\Request;
use App\Modules\Requests\Presentation\Http\Requests\ChooseOfferRequest;
use App\Modules\Requests\Presentation\Http\Requests\StoreOfferRequest;
use App\Modules\Requests\Presentation\Http\Resources\MissionResource;
use App\Modules\Requests\Presentation\Http\Resources\OfferResource;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request as HttpRequest;
use Illuminate\Support\Facades\Gate;
use Symfony\Component\HttpFoundation\Response;

/**
 * Endpoints /requests/{id}/offers et /choose-offer.
 * Le middleware `role:provider` + `provider.validated` (routes) exige
 * un intervenant validé ; les policies vérifient l'objet.
 */
class OfferController
{
    /** GET /requests/{request}/offers → { data: Offer[] } */
    public function index(HttpRequest $request, Request $serviceRequest): JsonResponse
    {
        Gate::authorize('viewAny', [Offer::class, $serviceRequest]);

        $offers = $serviceRequest->offers()->with('provider')->latest()->get();

        return response()->json([
            'data' => OfferResource::collection($offers)->resolve($request),
        ]);
    }

    /** POST /requests/{request}/offers → 201 Offer | 403 | 409 | 422 */
    public function store(
        StoreOfferRequest $request,
        Request $serviceRequest,
        SubmitOffer $submit,
    ): JsonResponse {
        Gate::authorize('create', [Offer::class, $serviceRequest]);

        $offer = $submit->execute(
            $request->user(),
            $serviceRequest,
            $request->validated(),
        );

        $client = $serviceRequest->client;
        if ($client !== null) {
            app(NotifyUser::class)->execute(
                $client,
                'offer',
                'Nouvelle offre',
                "{$request->user()->pseudonym} a fait une offre sur « {$serviceRequest->title} ».",
                "/demandes/{$serviceRequest->id}/offres",
            );
        }

        return response()->json(
            OfferResource::make($offer->load('provider'))->resolve($request),
            Response::HTTP_CREATED,
        );
    }

    /** POST /requests/{request}/choose-offer → 200 Mission | 403 | 404 | 409 */
    public function choose(
        ChooseOfferRequest $request,
        Request $serviceRequest,
        ChooseOffer $choose,
    ): JsonResponse {
        // Seul le propriétaire choisit, sur une demande encore ouverte.
        Gate::authorize('chooseOffer', $serviceRequest);

        $mission = $choose->execute(
            $request->user(),
            $serviceRequest,
            $request->validated('offer_id'),
        );

        MissionUpdated::dispatch($mission->fresh());
        $provider = $mission->provider;
        if ($provider !== null) {
            app(NotifyUser::class)->execute(
                $provider,
                'mission',
                'Offre acceptée',
                "Votre offre sur « {$serviceRequest->title} » a été retenue — mission attribuée.",
                "/missions/{$mission->id}",
            );
        }

        return response()->json(
            MissionResource::make($mission)->resolve($request),
        );
    }
}
