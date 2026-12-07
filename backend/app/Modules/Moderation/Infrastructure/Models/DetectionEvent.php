<?php

namespace App\Modules\Moderation\Infrastructure\Models;

use App\Modules\Identity\Infrastructure\Models\User;
use App\Modules\Requests\Infrastructure\Models\Mission;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * Événement du journal de détection (section 04.A) : une ligne par
 * texte inspecté. Le texte brut n'est jamais conservé — seulement son
 * SHA-256 (`raw_hash`) et la forme `normalized`.
 *
 * @property string $id
 * @property string $user_id
 * @property string|null $mission_id
 * @property string $source
 * @property string $raw_hash
 * @property string $normalized
 * @property list<string> $rule_hits
 * @property int $score
 * @property string $decision
 * @property Carbon $created_at
 * @property-read User $user
 * @property-read Mission|null $mission
 */
class DetectionEvent extends Model
{
    use HasUuids;

    public const UPDATED_AT = null;

    protected $fillable = [
        'user_id', 'mission_id', 'source', 'raw_hash',
        'normalized', 'rule_hits', 'score', 'decision',
    ];

    protected function casts(): array
    {
        return [
            'rule_hits' => 'array',
            'score' => 'integer',
            'created_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** @return BelongsTo<Mission, $this> */
    public function mission(): BelongsTo
    {
        return $this->belongsTo(Mission::class);
    }
}
