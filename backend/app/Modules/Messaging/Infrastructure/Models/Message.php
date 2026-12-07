<?php

namespace App\Modules\Messaging\Infrastructure\Models;

use App\Modules\Identity\Infrastructure\Models\User;
use App\Modules\Requests\Infrastructure\Models\Mission;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * Message d'une mission. `masked` indique que le corps a été remplacé
 * par l'avertissement anti-contacts (le texte d'origine n'est JAMAIS
 * stocké). Pas de `updated_at` : un message ne se modifie pas.
 *
 * @property string $id
 * @property string $mission_id
 * @property string $sender_id
 * @property string $body
 * @property bool $masked
 * @property Carbon $created_at
 * @property-read Mission $mission
 * @property-read User $sender
 */
class Message extends Model
{
    use HasUuids;

    public const UPDATED_AT = null;

    protected $fillable = ['mission_id', 'sender_id', 'body', 'masked'];

    protected function casts(): array
    {
        return [
            'masked' => 'boolean',
            'created_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<Mission, $this> */
    public function mission(): BelongsTo
    {
        return $this->belongsTo(Mission::class);
    }

    /** @return BelongsTo<User, $this> */
    public function sender(): BelongsTo
    {
        return $this->belongsTo(User::class, 'sender_id');
    }
}
