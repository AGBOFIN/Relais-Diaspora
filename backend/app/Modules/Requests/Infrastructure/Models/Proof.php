<?php

namespace App\Modules\Requests\Infrastructure\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * Preuve photo déposée par l'intervenant (stockée sur le disque privé,
 * jamais d'URL publique — l'accès passe par une route authentifiée).
 *
 * @property string $id
 * @property string $mission_id
 * @property string $path
 * @property string $mime
 * @property int $size
 * @property Carbon|null $taken_at
 * @property string|null $note
 * @property Carbon $created_at
 * @property-read Mission $mission
 */
class Proof extends Model
{
    use HasUuids;

    protected $fillable = [
        'mission_id', 'path', 'mime', 'size', 'taken_at', 'note',
    ];

    protected function casts(): array
    {
        return ['taken_at' => 'datetime', 'size' => 'integer'];
    }

    /** @return BelongsTo<Mission, $this> */
    public function mission(): BelongsTo
    {
        return $this->belongsTo(Mission::class);
    }
}
