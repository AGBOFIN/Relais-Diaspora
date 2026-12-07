<?php

namespace App\Modules\Requests\Application\Actions;

use App\Modules\Requests\Domain\Enums\MissionStatus;
use App\Modules\Requests\Domain\Enums\MissionStepKind;
use App\Modules\Requests\Domain\Services\MissionStateMachine;
use App\Modules\Requests\Infrastructure\Models\Mission;
use App\Modules\Requests\Infrastructure\Models\Proof;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;

/**
 * Dépôt d'une preuve photo par l'intervenant. Comme le mock : si aucune
 * étape « proof_deposited » n'existe encore, on l'ajoute et la mission
 * passe « preuve_deposee ».
 */
class DepositProof
{
    public function __construct(
        private readonly StoreMissionProof $storeProof,
    ) {}

    public function execute(
        Mission $mission,
        UploadedFile $file,
        ?string $note = null,
    ): Proof {
        return DB::transaction(function () use ($mission, $file, $note) {
            $proof = $this->storeProof->execute($mission, $file, $note);

            if (! $mission->steps()
                ->where('kind', MissionStepKind::ProofDeposited)
                ->exists()) {
                $mission->steps()->create([
                    'kind' => MissionStepKind::ProofDeposited,
                    'note' => 'Preuve photo déposée',
                    'proof_id' => $proof->id,
                ]);

                if (MissionStateMachine::canReach(
                    $mission->status,
                    MissionStatus::PreuveDeposee,
                )) {
                    $mission->forceFill(['status' => MissionStatus::PreuveDeposee])->save();
                }
            }

            return $proof;
        });
    }
}
