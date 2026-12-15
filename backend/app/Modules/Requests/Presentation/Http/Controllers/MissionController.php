<?php

namespace App\Modules\Requests\Presentation\Http\Controllers;

use App\Modules\Moderation\Application\Actions\ReportMission;
use App\Modules\Requests\Application\Actions\CancelMission;
use App\Modules\Requests\Application\Actions\ListMissions;
use App\Modules\Requests\Infrastructure\Models\Mission;
use App\Modules\Requests\Presentation\Http\Resources\MissionDetailResource;
use App\Modules\Requests\Presentation\Http\Resources\MissionResource;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request as HttpRequest;
use Illuminate\Support\Facades\Gate;

/**
 * Endpoints /missions : liste « mes missions » et détail (frise incluse).
 */
class MissionController
{
    /** GET /missions → { data: Mission[] } */
    public function index(HttpRequest $request, ListMissions $list): JsonResponse
    {
        $filters = $request->validate([
            'status' => ['sometimes', 'string'],
            'role' => ['sometimes', 'string', 'in:client,provider'],
        ]);

        $missions = $list->execute(
            $request->user(),
            $filters['status'] ?? null,
            $filters['role'] ?? null,
        );

        return response()->json([
            'data' => MissionResource::collection($missions)->resolve($request),
        ]);
    }

    /** GET /missions/{mission} → MissionDetail | 403 | 404 */
    public function show(HttpRequest $request, Mission $mission): JsonResponse
    {
        Gate::authorize('view', $mission);

        return response()->json(
            MissionDetailResource::make($mission->loadMissing([
                'request.items', 'client', 'provider',
                'steps.proof', 'proofs', 'payment',
            ]))->resolve($request),
        );
    }

    /** POST /missions/{mission}/cancel → Mission (client, avant mise en route) */
    public function cancel(HttpRequest $request, Mission $mission, CancelMission $cancel): JsonResponse
    {
        Gate::authorize('cancel', $mission);

        return response()->json(
            MissionDetailResource::make($cancel->execute($mission))->resolve($request),
        );
    }

    /** POST /missions/{mission}/report → { reported: true } (participant) */
    public function report(HttpRequest $request, Mission $mission, ReportMission $report): JsonResponse
    {
        Gate::authorize('report', $mission);

        $data = $request->validate([
            'body' => ['required', 'string', 'min:10', 'max:2000'],
        ]);

        $report->execute($request->user(), $mission, $data['body']);

        return response()->json(['reported' => true], 201);
    }
}
