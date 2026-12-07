<?php

namespace App\Modules\Payment\Presentation\Http\Controllers;

use App\Modules\Payment\Application\Actions\ResolveDispute;
use App\Modules\Payment\Infrastructure\Models\Dispute;
use App\Modules\Payment\Presentation\Http\Requests\ResolveDisputeRequest;
use App\Modules\Payment\Presentation\Http\Resources\DisputeResource;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request as HttpRequest;

/**
 * Litiges côté back-office (réservé par le middleware role:manager,admin).
 */
class ManagerDisputeController
{
    /** GET /manager/disputes → { data: Dispute[] } (ouverts uniquement) */
    public function index(HttpRequest $request): JsonResponse
    {
        $disputes = Dispute::where('state', 'open')
            ->with('opener')
            ->latest()
            ->limit(100)
            ->get();

        return response()->json([
            'data' => DisputeResource::collection($disputes)->resolve($request),
        ]);
    }

    /** POST /manager/disputes/{dispute}/resolve → 200 litige tranché */
    public function resolve(ResolveDisputeRequest $request, Dispute $dispute, ResolveDispute $resolve): JsonResponse
    {
        $resolve->execute(
            $request->user(),
            $dispute,
            $request->validated('decision'),
            $request->validated('motive'),
        );

        return response()->json(['message' => 'Litige tranché.']);
    }
}
