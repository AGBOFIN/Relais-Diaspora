<?php

namespace App\Modules\Requests\Application\Actions;

use App\Modules\Requests\Domain\Enums\MissionStatus;
use App\Modules\Requests\Domain\Enums\MissionStepKind;
use App\Modules\Requests\Domain\Services\MissionStateMachine;
use App\Modules\Requests\Infrastructure\Models\Mission;
use App\Modules\Requests\Infrastructure\Models\MissionStep;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;

/**
 * L'intervenant déclare une étape de la frise (kind + note optionnelle,
 * photo/justificatif optionnel). L'étape est toujours enregistrée ; le
 * statut de la mission n'avance que si l'état cible est ATTEIGNABLE
 * depuis l'état courant (machine à états — jamais de régression).
 */
class DeclareStep
{
    /** Correspondance étape déclarée → statut de mission visé. */
    private const STATUS_MAP = [
        'in_progress' => MissionStatus::EnCours,
        'proof_deposited' => MissionStatus::PreuveDeposee,
        'on_the_way' => MissionStatus::EnRoute,
        'delivered' => MissionStatus::Livree,
        'confirmed' => MissionStatus::Confirmee,
        'cancelled' => MissionStatus::Annulee,
    ];

    public function __construct(
        private readonly StoreMissionProof $storeProof,
    ) {}

    /**
     * @param  array{kind: string, note?: ?string}  $data
     */
    public function execute(
        Mission $mission,
        array $data,
        ?UploadedFile $file = null,
    ): MissionStep {
        return DB::transaction(function () use ($mission, $data, $file) {
            $proof = $file !== null
                ? $this->storeProof->execute($mission, $file, $data['note'] ?? null)
                : null;

            $step = $mission->steps()->create([
                'kind' => MissionStepKind::from($data['kind']),
                'note' => $data['note'] ?? null,
                'proof_id' => $proof?->id,
            ]);

            $this->advance($mission, $data['kind']);

            return $step->loadMissing('proof');
        });
    }

    /** Fait avancer le statut si la transition est permise. */
    private function advance(Mission $mission, string $kind): void
    {
        $target = self::STATUS_MAP[$kind] ?? null;

        if ($target !== null
            && MissionStateMachine::canReach($mission->status, $target)) {
            $mission->forceFill(['status' => $target])->save();
        }
    }
}
