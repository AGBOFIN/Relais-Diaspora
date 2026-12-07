<?php

namespace App\Modules\Payment\Infrastructure\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * Écriture du grand livre : AJOUT SEUL. Le trigger PostgreSQL
 * `ledger_no_change` (migration LOT 4A) interdit UPDATE et DELETE —
 * toute tentative lève une exception en base.
 *
 * @property string $id
 * @property string $payment_id
 * @property string $kind sequestre|versement|cloture|remboursement
 * @property int $amount_xof entier FCFA
 * @property Carbon $created_at
 */
class LedgerEntry extends Model
{
    use HasUuids;

    public const UPDATED_AT = null;

    protected $fillable = ['payment_id', 'kind', 'amount_xof'];

    protected function casts(): array
    {
        return ['amount_xof' => 'integer'];
    }

    /** @return BelongsTo<Payment, $this> */
    public function payment(): BelongsTo
    {
        return $this->belongsTo(Payment::class);
    }

    /**
     * Écrit une entrée de journal pour un mouvement d'argent.
     * Appelée UNIQUEMENT lors d'une transition d'état du paiement.
     */
    public static function record(Payment $payment, string $kind): self
    {
        return self::create([
            'payment_id' => $payment->id,
            'kind' => $kind,
            'amount_xof' => $payment->amount_xof,
        ]);
    }
}
