<?php

namespace App\Modules\Payment\Infrastructure\Models;

use App\Modules\Payment\Domain\Enums\PaymentState;
use App\Modules\Requests\Infrastructure\Models\Mission;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Support\Carbon;

/**
 * Paiement simulé (séquestre) d'une mission. Deux OTP distincts :
 * `remise_otp` (client valide la remise → verse) et `reception_otp`
 * (intervenant confirme la réception → cloture). Jamais exposés.
 *
 * @property string $id
 * @property string $mission_id
 * @property int $amount_xof
 * @property PaymentState $state
 * @property string|null $reference
 * @property string|null $idempotency_key
 * @property string $remise_otp
 * @property string|null $reception_otp
 * @property Carbon|null $remise_confirmed_at
 * @property Carbon|null $reception_confirmed_at
 * @property list<array{state: string, at: string}>|null $timeline
 * @property Carbon $created_at
 * @property-read Mission $mission
 * @property-read Collection<int, Dispute> $disputes
 * @property-read Collection<int, LedgerEntry> $ledgerEntries
 * @property-read Dispute|null $openDispute
 */
class Payment extends Model
{
    use HasUuids;

    protected $fillable = [
        'mission_id', 'amount_xof', 'state', 'reference',
        'idempotency_key', 'remise_otp', 'reception_otp',
        'remise_confirmed_at', 'reception_confirmed_at', 'timeline',
    ];

    protected $hidden = ['remise_otp', 'reception_otp'];

    protected function casts(): array
    {
        return [
            'state' => PaymentState::class,
            'amount_xof' => 'integer',
            'timeline' => 'array',
            'remise_confirmed_at' => 'datetime',
            'reception_confirmed_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<Mission, $this> */
    public function mission(): BelongsTo
    {
        return $this->belongsTo(Mission::class);
    }

    /** @return HasMany<Dispute, $this> */
    public function disputes(): HasMany
    {
        return $this->hasMany(Dispute::class);
    }

    /** @return HasMany<LedgerEntry, $this> */
    public function ledgerEntries(): HasMany
    {
        return $this->hasMany(LedgerEntry::class);
    }

    /** @return HasOne<Dispute, $this> */
    public function openDispute(): HasOne
    {
        return $this->hasOne(Dispute::class)->where('state', 'open');
    }

    /** Ajoute une entrée à la frise d'états. */
    public function pushTimeline(string $state): void
    {
        $timeline = $this->timeline ?? [];
        $timeline[] = ['state' => $state, 'at' => now()->toISOString()];
        $this->forceFill(['timeline' => $timeline])->save();
    }

    /**
     * Horodatage d'entrée dans un état donné (dernière occurrence
     * de la frise) — utilisé pour le délai de litige de 72 h.
     */
    public function enteredStateAt(string $state): ?Carbon
    {
        $at = null;
        foreach ($this->timeline ?? [] as $entry) {
            if (($entry['state'] ?? null) === $state && isset($entry['at'])) {
                $at = Carbon::parse($entry['at']);
            }
        }

        return $at;
    }
}
