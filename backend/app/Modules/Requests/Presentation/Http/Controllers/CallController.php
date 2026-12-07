<?php

namespace App\Modules\Requests\Presentation\Http\Controllers;

use App\Modules\Requests\Application\Actions\IssueCallToken;
use App\Modules\Requests\Infrastructure\Models\Mission;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Gate;

/**
 * Jeton d'appel audio (LiveKit simulé) — participants de la mission.
 */
class CallController
{
    /** POST /missions/{mission}/call-token → CallToken 200 */
    public function store(Mission $mission, IssueCallToken $issue): JsonResponse
    {
        Gate::authorize('call', $mission);

        return response()->json(
            $issue->execute($mission, request()->user()),
        );
    }
}
