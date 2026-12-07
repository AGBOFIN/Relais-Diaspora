<?php

namespace App\Modules\Requests\Infrastructure\Models;

use App\Modules\Identity\Infrastructure\Models\User;
use App\Modules\Payment\Infrastructure\Models\Payment;
use App\Modules\Requests\Domain\Enums\MissionStatus;
use App\Modules\Requests\Domain\Enums\RequestType;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Support\Carbon;

/**
 * Mission : créée quand le client choisit une offre. `request_id` est
 * unique — une seule mission par demande.
 *
 * @property string $id
 * @property string $request_id
 * @property string $client_id
 * @property string $provider_id
 * @property string $offer_id
 * @property MissionStatus $status
 * @property string $title
 * @property RequestType $type
 * @property int $price_xof
 * @property Carbon $created_at
 * @property-read Request $request
 * @property-read User $client
 * @property-read User $provider
 * @property-read Offer $offer
 * @property-read Collection<int, MissionStep> $steps
 * @property-read Collection<int, Proof> $proofs
 * @property-read DeliveryCode|null $deliveryCode
 * @property-read Payment|null $payment
 */
class Mission extends Model
{
    use HasUuids;

    protected $fillable = [
        'request_id', 'client_id', 'provider_id', 'offer_id',
        'status', 'title', 'type', 'price_xof',
    ];

    protected function casts(): array
    {
        return [
            'status' => MissionStatus::class,
            'type' => RequestType::class,
            'price_xof' => 'integer',
        ];
    }

    /** @return BelongsTo<Request, $this> */
    public function request(): BelongsTo
    {
        return $this->belongsTo(Request::class);
    }

    /** @return BelongsTo<User, $this> */
    public function client(): BelongsTo
    {
        return $this->belongsTo(User::class, 'client_id');
    }

    /** @return BelongsTo<User, $this> */
    public function provider(): BelongsTo
    {
        return $this->belongsTo(User::class, 'provider_id');
    }

    /** @return BelongsTo<Offer, $this> */
    public function offer(): BelongsTo
    {
        return $this->belongsTo(Offer::class);
    }

    /** @return HasMany<MissionStep, $this> */
    public function steps(): HasMany
    {
        return $this->hasMany(MissionStep::class);
    }

    /** @return HasMany<Proof, $this> */
    public function proofs(): HasMany
    {
        return $this->hasMany(Proof::class);
    }

    /** @return HasOne<DeliveryCode, $this> */
    public function deliveryCode(): HasOne
    {
        return $this->hasOne(DeliveryCode::class);
    }

    /** @return HasOne<Payment, $this> */
    public function payment(): HasOne
    {
        return $this->hasOne(Payment::class);
    }
}
