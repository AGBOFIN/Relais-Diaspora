<?php

namespace App\Modules\Requests\Presentation\Http\Controllers;

use App\Modules\Requests\Application\Actions\DeliveryCodeService;
use App\Modules\Requests\Infrastructure\Models\Mission;
use App\Modules\Requests\Presentation\Http\Requests\VerifyDeliveryCodeRequest;
use App\Modules\Requests\Presentation\Http\Resources\MissionResource;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Gate;

/**
 * Code de remise : consultation par le client, saisie par l'intervenant.
 */
class DeliveryCodeController
{
    /** GET /missions/{mission}/delivery-code → {code, expires_at} */
    public function show(Mission $mission, DeliveryCodeService $service): JsonResponse
    {
        Gate::authorize('viewDeliveryCode', $mission);

        $code = $service->forClient($mission);

        return response()->json([
            'code' => $code->code,
            'expires_at' => $code->expires_at->toISOString(),
        ]);
    }

    /** POST /missions/{mission}/delivery-code/verify → Mission 200 */
    public function verify(
        VerifyDeliveryCodeRequest $request,
        Mission $mission,
        DeliveryCodeService $service,
    ): JsonResponse {
        Gate::authorize('verifyDeliveryCode', $mission);

        $updated = $service->verify($mission, $request->validated('code'));

        return response()->json(
            MissionResource::make($updated)->resolve($request),
        );
    }
}
