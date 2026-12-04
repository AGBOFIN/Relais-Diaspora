<?php

namespace App\Modules\Requests\Infrastructure\Models;

use App\Modules\Identity\Infrastructure\Models\User;
use App\Modules\Requests\Domain\Enums\RequestStatus;
use App\Modules\Requests\Domain\Enums\RequestType;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Support\Carbon;

/**
 * Demande d'un client (course, service, maison, construction).
 *
 * @property string $id
 * @property string $client_id
 * @property RequestType $type
 * @property string $title
 * @property string|null $description
 * @property int|null $budget_cap_xof
 * @property string|null $location
 * @property Carbon|null $deadline_at
 * @property RequestStatus $status
 * @property array<string, mixed>|null $details
 * @property Carbon $created_at
 * @property-read User $client
 * @property-read Collection<int, RequestItem> $items
 * @property-read Collection<int, Offer> $offers
 * @property-read Mission|null $mission
 */
class Request extends Model
{
    use HasUuids;

    protected $fillable = [
        'client_id', 'type', 'title', 'description', 'budget_cap_xof',
        'location', 'deadline_at', 'status', 'details',
    ];

    protected function casts(): array
    {
        return [
            'type' => RequestType::class,
            'status' => RequestStatus::class,
            'budget_cap_xof' => 'integer',
            'deadline_at' => 'datetime',
            'details' => 'array',
        ];
    }

    /** @return BelongsTo<User, $this> */
    public function client(): BelongsTo
    {
        return $this->belongsTo(User::class, 'client_id');
    }

    /** @return HasMany<RequestItem, $this> */
    public function items(): HasMany
    {
        return $this->hasMany(RequestItem::class);
    }

    /** @return HasMany<Offer, $this> */
    public function offers(): HasMany
    {
        return $this->hasMany(Offer::class);
    }

    /** @return HasOne<Mission, $this> */
    public function mission(): HasOne
    {
        return $this->hasOne(Mission::class);
    }
}
