<?php

namespace App\Modules\Requests\Infrastructure\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * Article d'une course (request_items). Pour les autres types, les
 * informations propres vivent dans `requests.details` (JSON).
 *
 * @property string $id
 * @property string $request_id
 * @property string $label
 * @property int $quantity
 * @property Carbon $created_at
 * @property-read Request $request
 */
class RequestItem extends Model
{
    use HasUuids;

    protected $fillable = ['request_id', 'label', 'quantity'];

    protected function casts(): array
    {
        return ['quantity' => 'integer'];
    }

    /** @return BelongsTo<Request, $this> */
    public function request(): BelongsTo
    {
        return $this->belongsTo(Request::class);
    }
}
