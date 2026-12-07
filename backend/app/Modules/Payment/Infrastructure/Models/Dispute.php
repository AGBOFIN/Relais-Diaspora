<?php

namespace App\Modules\Payment\Infrastructure\Models;

use App\Modules\Identity\Infrastructure\Models\User;
use App\Modules\Requests\Infrastructure\Models\Mission;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * Litige ouvert sur un paiement, tranché par un responsable
 * (décision : pay → versement, refund → remboursement).
 *
 * @property string $id
 * @property string $payment_id
 * @property string $mission_id
 * @property int $amount_xof
 * @property string $reason
 * @property string $opened_by
 * @property string $state
 * @property string|null $decision
 * @property string|null $motive
 * @property string|null $resolved_by
 * @property Carbon|null $resolved_at
 * @property Carbon $created_at
 * @property-read Payment $payment
 * @property-read Mission $mission
 * @property-read User $opener
 */
class Dispute extends Model
{
    use HasUuids;

    protected $fillable = [
        'payment_id', 'mission_id', 'amount_xof', 'reason',
        'opened_by', 'state', 'decision', 'motive',
        'resolved_by', 'resolved_at',
    ];

    protected function casts(): array
    {
        return [
            'amount_xof' => 'integer',
            'resolved_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<Payment, $this> */
    public function payment(): BelongsTo
    {
        return $this->belongsTo(Payment::class);
    }

    /** @return BelongsTo<Mission, $this> */
    public function mission(): BelongsTo
    {
        return $this->belongsTo(Mission::class);
    }

    /** @return BelongsTo<User, $this> */
    public function opener(): BelongsTo
    {
        return $this->belongsTo(User::class, 'opened_by');
    }
}
