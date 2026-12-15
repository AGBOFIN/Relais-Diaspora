<?php

namespace App\Modules\Requests\Presentation\Http\Controllers;

use App\Events\MissionUpdated;
use App\Modules\Identity\Application\Actions\NotifyUser;
use App\Modules\Requests\Application\Actions\DeclareStep;
use App\Modules\Requests\Application\Actions\DepositProof;
use App\Modules\Requests\Infrastructure\Models\Mission;
use App\Modules\Requests\Infrastructure\Models\Proof;
use App\Modules\Requests\Presentation\Http\Requests\DeclareStepRequest;
use App\Modules\Requests\Presentation\Http\Requests\DepositProofRequest;
use App\Modules\Requests\Presentation\Http\Resources\MissionStepResource;
use App\Modules\Requests\Presentation\Http\Resources\ProofResource;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Étapes de frise et preuves photos d'une mission (intervenant).
 */
class MissionStepController
{
    /** POST /missions/{mission}/steps → MissionStep 201 */
    public function store(DeclareStepRequest $request, Mission $mission, DeclareStep $declare): JsonResponse
    {
        Gate::authorize('declareStep', $mission);

        $step = $declare->execute(
            $mission,
            $request->validated(),
            $request->file('file'),
        );

        MissionUpdated::dispatch($mission->fresh());
        $client = $mission->client;
        if ($client !== null) {
            app(NotifyUser::class)->execute(
                $client,
                'step',
                'Nouvelle étape',
                "« {$mission->request?->title} » : {$step->kind->value}.",
                "/missions/{$mission->id}",
            );
        }

        return response()->json(
            MissionStepResource::make($step)->resolve($request),
            201,
        );
    }

    /** POST /missions/{mission}/proofs → Proof 201 */
    public function storeProof(DepositProofRequest $request, Mission $mission, DepositProof $deposit): JsonResponse
    {
        Gate::authorize('declareStep', $mission);

        $proof = $deposit->execute(
            $mission,
            $request->file('file'),
            $request->validated('note'),
        );

        MissionUpdated::dispatch($mission->fresh());
        $client = $mission->client;
        if ($client !== null) {
            app(NotifyUser::class)->execute(
                $client,
                'step',
                'Preuve déposée',
                "« {$mission->request?->title} » : l'intervenant a déposé une preuve.",
                "/missions/{$mission->id}",
            );
        }

        return response()->json(
            ProofResource::make($proof)->resolve($request),
            201,
        );
    }

    /**
     * GET /missions/{mission}/proofs/{proof} → fichier image.
     * Route authentifiée de secours : le disque privé n'a pas d'URL publique.
     */
    public function showProof(Mission $mission, Proof $proof): StreamedResponse
    {
        Gate::authorize('view', $mission);
        abort_unless($proof->mission_id === $mission->id, 404);

        return Storage::disk('private')->response(
            $proof->path,
            $proof->id.'.'.pathinfo($proof->path, PATHINFO_EXTENSION),
            ['Content-Type' => $proof->mime],
        );
    }
}
