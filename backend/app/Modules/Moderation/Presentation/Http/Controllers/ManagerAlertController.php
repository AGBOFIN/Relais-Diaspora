<?php

namespace App\Modules\Moderation\Presentation\Http\Controllers;

use App\Modules\Moderation\Infrastructure\Models\Alert;
use App\Modules\Moderation\Presentation\Http\Resources\AlertResource;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request as HttpRequest;

/**
 * Alertes de détection de contacts — back-office responsable
 * (route protégée par role:manager,admin).
 */
class ManagerAlertController
{
    /** GET /manager/alerts → { data: Alert[] } */
    public function index(HttpRequest $request): JsonResponse
    {
        $alerts = Alert::with('user')
            ->latest()
            ->limit(100)
            ->get();

        return response()->json([
            'data' => AlertResource::collection($alerts)->resolve($request),
        ]);
    }

    /**
     * PATCH /manager/alerts/{alert} → Alert
     * Marque l'alerte comme traitée (`handled`) — corps optionnel
     * `{ status: 'handled' }`, `open` ré-ouvre.
     */
    public function update(HttpRequest $request, Alert $alert): JsonResponse
    {
        $data = $request->validate([
            'status' => ['sometimes', 'string', 'in:open,handled'],
        ]);

        $alert->forceFill(['status' => $data['status'] ?? 'handled'])->save();

        return response()->json(
            AlertResource::make($alert->fresh('user'))->resolve($request),
        );
    }
}
