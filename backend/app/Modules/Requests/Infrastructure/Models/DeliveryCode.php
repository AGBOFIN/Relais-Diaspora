<?php

namespace App\Modules\Requests\Infrastructure\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * Code de remise à usage unique : affiché au client, saisi par
 * l'intervenant pour marquer la mission « livrée ».
 *
 * @property string $id
 * @property string $mission_id
 * @property string $code
 * @property int $attempts
 * @property Carbon|null $used_at
 * @property Carbon $expires_at
 * @property Carbon $created_at
 * @property-read Mission $mission
 */
class DeliveryCode extends Model
{
    use HasUuids;

    public const MAX_ATTEMPTS = 5;

    protected $fillable = [
        'mission_id', 'code', 'attempts', 'used_at', 'expires_at',
    ];

    protected function casts(): array
    {
        return [
            'attempts' => 'integer',
            'used_at' => 'datetime',
            'expires_at' => 'datetime',
        ];
    }

    /** Le code est-il encore saisissable ? */
    public function isUsable(): bool
    {
        return $this->used_at === null
            && $this->expires_at->isFuture()
            && $this->attempts < self::MAX_ATTEMPTS;
    }

    /** @return BelongsTo<Mission, $this> */
    public function mission(): BelongsTo
    {
        return $this->belongsTo(Mission::class);
    }
}
