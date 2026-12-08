<?php

namespace App\Modules\Requests\Infrastructure\Models;

use App\Modules\Identity\Infrastructure\Models\User;
use App\Modules\Requests\Domain\Enums\OfferStatus;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * Offre d'un intervenant sur une demande (une seule par couple
 * demande/intervenant, garantie par l'index unique SQL).
 *
 * @property string $id
 * @property string $request_id
 * @property string $provider_id
 * @property int $price_xof
 * @property int $delay_hours
 * @property string|null $note
 * @property OfferStatus $status
 * @property Carbon $created_at
 * @property-read Request $request
 * @property-read User $provider
 */
class Offer extends Model
{
    use HasUuids;

    protected $fillable = [
        'request_id', 'provider_id', 'price_xof', 'delay_hours', 'note', 'status',
    ];

    protected function casts(): array
    {
        return [
            'status' => OfferStatus::class,
            'price_xof' => 'integer',
            'delay_hours' => 'integer',
        ];
    }

    /** @return BelongsTo<Request, $this> */
    public function request(): BelongsTo
    {
        return $this->belongsTo(Request::class);
    }

    /** @return BelongsTo<User, $this> */
    public function provider(): BelongsTo
    {
        return $this->belongsTo(User::class, 'provider_id');
    }
}
