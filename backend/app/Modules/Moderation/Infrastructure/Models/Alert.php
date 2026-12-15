<?php

namespace App\Modules\Moderation\Infrastructure\Models;

use App\Modules\Identity\Infrastructure\Models\User;
use App\Modules\Requests\Infrastructure\Models\Mission;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * Alerte de modération : créée quand la détection de contacts trouve
 * quelque chose dans un message (masked_message / blocked_message /
 * repeated_detection). Visible par les responsables via /manager/alerts.
 *
 * @property string $id
 * @property string $user_id
 * @property string|null $mission_id
 * @property string $kind
 * @property int $score
 * @property string $decision
 * @property string|null $body
 * @property string $status
 * @property Carbon $created_at
 * @property-read User $user
 * @property-read Mission|null $mission
 */
class Alert extends Model
{
    use HasUuids;

    protected $fillable = [
        'user_id', 'mission_id', 'kind', 'score', 'decision', 'status', 'body',
    ];

    protected function casts(): array
    {
        return ['score' => 'integer'];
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
