<?php

namespace App\Modules\Requests\Presentation\Http\Controllers;

use App\Modules\Requests\Application\Actions\CreateRequest;
use App\Modules\Requests\Application\Actions\ListRequests;
use App\Modules\Requests\Domain\Enums\RequestStatus;
use App\Modules\Requests\Domain\Enums\RequestType;
use App\Modules\Requests\Infrastructure\Models\Request;
use App\Modules\Requests\Presentation\Http\Requests\StoreRequestRequest;
use App\Modules\Requests\Presentation\Http\Resources\RequestResource;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request as HttpRequest;
use Illuminate\Support\Facades\Gate;
use Symfony\Component\HttpFoundation\Response;

/**
 * Endpoints /requests : liste filtrée, publication, détail.
 * Toute la logique métier vit dans les Actions ; ici on valide les
 * entrées, on vérifie les droits (policy) et on formate la réponse.
 */
class RequestController
{
    /** GET /requests → { data: Request[] } */
    public function index(HttpRequest $request, ListRequests $list): JsonResponse
    {
        // Filtres du contrat : type, status, mine.
        $filters = $request->validate([
            'type' => ['sometimes', 'string'],
            'status' => ['sometimes', 'string'],
            'mine' => ['sometimes', 'boolean'],
        ]);

        $requests = $list->execute(
            $request->user(),
            isset($filters['type']) ? RequestType::tryFrom($filters['type']) : null,
            isset($filters['status']) ? RequestStatus::tryFrom($filters['status']) : null,
            (bool) ($filters['mine'] ?? false),
        );

        return response()->json([
            'data' => RequestResource::collection($requests)->resolve($request),
        ]);
    }

    /** POST /requests → 201 Request | 403 non-client | 422 */
    public function store(StoreRequestRequest $request, CreateRequest $create): JsonResponse
    {
        // Seul un client publie une demande (policy → 403 sinon).
        Gate::authorize('create', Request::class);

        $created = $create->execute($request->user(), $request->validatedDetails());

        return response()->json(
            RequestResource::make($created->load(['items', 'client']))->resolve($request),
            Response::HTTP_CREATED,
        );
    }

    /** GET /requests/{request} → Request | 404 | 403 */
    public function show(HttpRequest $request, Request $serviceRequest): JsonResponse
    {
        Gate::authorize('view', $serviceRequest);

        return response()->json(
            RequestResource::make(
                $serviceRequest->load(['items', 'client']),
            )->resolve($request),
        );
    }
}
