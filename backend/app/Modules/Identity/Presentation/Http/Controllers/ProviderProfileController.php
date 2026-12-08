<?php

namespace App\Modules\Identity\Presentation\Http\Controllers;

use App\Modules\Identity\Application\Actions\UpsertProviderProfile;
use App\Modules\Identity\Infrastructure\Models\ProviderProfile;
use App\Modules\Identity\Presentation\Http\Requests\StoreProviderProfileRequest;
use App\Modules\Identity\Presentation\Http\Resources\ProviderProfileResource;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Endpoints /providers/me/* : déclaration et consultation du profil
 * intervenant de l'utilisateur connecté.
 */
class ProviderProfileController
{
    /** POST /providers/me/profile → 201 ProviderProfile | 422 */
    public function store(
        StoreProviderProfileRequest $request,
        UpsertProviderProfile $upsert,
    ): JsonResponse {
        $validated = $request->validated();

        $profile = $upsert->execute(
            $request->user(),
            ['kind' => $validated['kind'], 'city' => $validated['city'] ?? null],
            $request->file('fictive_doc'),
        );

        return response()->json(
            ProviderProfileResource::make($profile->load('user'))->resolve($request),
            Response::HTTP_CREATED,
        );
    }

    /** GET /providers/me → 200 ProviderProfile | 404 */
    public function me(Request $request): JsonResponse
    {
        $profile = ProviderProfile::where('user_id', $request->user()->id)
            ->with('user')
            ->first();

        if ($profile === null) {
            return response()->json(['message' => 'Pas de profil intervenant.'], 404);
        }

        return response()->json(
            ProviderProfileResource::make($profile)->resolve($request),
        );
    }
}
