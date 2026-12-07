<?php

namespace App\Modules\Identity\Presentation\Http\Controllers;

use App\Modules\Identity\Infrastructure\Models\PushSubscription;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Symfony\Component\HttpFoundation\Response;

/**
 * Abonnements Web Push : enregistrement de l'endpoint + clés VAPID
 * fournis par PushManager.subscribe() côté navigateur.
 */
class PushSubscriptionController
{
    /** POST /push/subscriptions → 201 abonnement enregistré */
    public function store(Request $request): JsonResponse
    {
        $validated = Validator::make($request->all(), [
            'endpoint' => ['required', 'url', 'max:500'],
            'keys' => ['required', 'array'],
            'keys.p256dh' => ['required', 'string'],
            'keys.auth' => ['required', 'string'],
        ])->validate();

        // endpoint unique : on ré-associe au compte courant si le
        // navigateur change de session (évite les doublons).
        PushSubscription::updateOrCreate(
            ['endpoint' => $validated['endpoint']],
            ['user_id' => $request->user()->id, 'keys' => $validated['keys']],
        );

        return response()->json(
            ['message' => 'Abonnement enregistré.'],
            Response::HTTP_CREATED,
        );
    }
}
