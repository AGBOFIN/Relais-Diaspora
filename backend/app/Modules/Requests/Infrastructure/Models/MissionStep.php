<?php

namespace App\Modules\Requests\Infrastructure\Models;

use App\Modules\Requests\Domain\Enums\MissionStepKind;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * Étape de la frise d'une mission (mission_steps). Pas de `updated_at` :
 * une étape est un événement, elle ne se modifie pas.
 *
 * @property string $id
 * @property string $mission_id
 * @property MissionStepKind $kind
 * @property string|null $note
 * @property string|null $proof_id
 * @property Carbon $created_at
 * @property-read Mission $mission
 * @property-read Proof|null $proof
 */
class MissionStep extends Model
{
    use HasUuids;

    public const UPDATED_AT = null;

    protected $fillable = ['mission_id', 'kind', 'note', 'proof_id'];

    protected function casts(): array
    {
        return [
            'kind' => MissionStepKind::class,
            'created_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<Mission, $this> */
    public function mission(): BelongsTo
    {
        return $this->belongsTo(Mission::class);
    }

    /** @return BelongsTo<Proof, $this> */
    public function proof(): BelongsTo
    {
        return $this->belongsTo(Proof::class);
    }
}
