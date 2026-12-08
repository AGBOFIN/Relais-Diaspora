<?php

namespace App\Modules\Identity\Infrastructure\Models;

use App\Modules\Identity\Domain\Enums\ProviderKind;
use App\Modules\Identity\Domain\Enums\ProviderProfileStatus;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * Profil intervenant déclaré par un provider, validé par un responsable.
 *
 * @property string $id
 * @property string $user_id
 * @property ProviderKind $kind
 * @property string|null $city
 * @property string|null $fictive_doc_path
 * @property ProviderProfileStatus $status
 * @property string|null $validated_by
 * @property Carbon|null $validated_at
 * @property string|null $decision_motive
 * @property Carbon $created_at
 * @property-read User $user
 * @property-read User|null $validator
 */
class ProviderProfile extends Model
{
    use HasUuids;

    protected $fillable = [
        'user_id', 'kind', 'city', 'fictive_doc_path', 'status',
        'validated_by', 'validated_at', 'decision_motive',
    ];

    protected function casts(): array
    {
        return [
            'kind' => ProviderKind::class,
            'status' => ProviderProfileStatus::class,
            'validated_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** @return BelongsTo<User, $this> */
    public function validator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'validated_by');
    }
}
