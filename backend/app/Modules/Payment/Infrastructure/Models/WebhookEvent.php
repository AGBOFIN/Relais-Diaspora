<?php

namespace App\Modules\Payment\Infrastructure\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * Webhook PSP reçu : `event_id` est UNIQUE — un rejeu (double envoi
 * du simulateur ou retry réseau) est reconnu et n'a aucun effet.
 *
 * @property string $id
 * @property string $event_id
 * @property string|null $signature
 * @property array<string, mixed>|null $payload
 * @property Carbon $received_at
 * @property Carbon|null $processed_at
 */
class WebhookEvent extends Model
{
    use HasUuids;

    // Pas de timestamps Eloquent : la table n'a que received_at/processed_at.
    public $timestamps = false;

    protected $fillable = ['event_id', 'signature', 'payload', 'received_at', 'processed_at'];

    protected function casts(): array
    {
        return [
            'payload' => 'array',
            'received_at' => 'datetime',
            'processed_at' => 'datetime',
        ];
    }
}
