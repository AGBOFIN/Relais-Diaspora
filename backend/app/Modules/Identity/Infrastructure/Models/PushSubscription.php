<?php

namespace App\Modules\Identity\Infrastructure\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * Abonnement Web Push d'un utilisateur (endpoint + clés du navigateur).
 *
 * @property string $id
 * @property string $user_id
 * @property string $endpoint
 * @property array{p256dh: string, auth: string} $keys
 * @property Carbon $created_at
 * @property-read User $user
 */
class PushSubscription extends Model
{
    use HasUuids;

    protected $fillable = ['user_id', 'endpoint', 'keys'];

    protected function casts(): array
    {
        return ['keys' => 'array'];
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
