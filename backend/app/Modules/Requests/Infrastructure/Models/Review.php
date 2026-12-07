<?php

namespace App\Modules\Requests\Infrastructure\Models;

use App\Modules\Identity\Infrastructure\Models\User;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * Avis client après clôture d'une mission (note 1-5 + commentaire).
 *
 * @property string $id
 * @property string $mission_id
 * @property string $author_id
 * @property int $rating
 * @property string|null $comment
 * @property Carbon $created_at
 * @property-read Mission $mission
 * @property-read User $author
 */
class Review extends Model
{
    use HasUuids;

    protected $fillable = [
        'mission_id', 'author_id', 'rating', 'comment',
    ];

    protected function casts(): array
    {
        return ['rating' => 'integer'];
    }

    /** @return BelongsTo<Mission, $this> */
    public function mission(): BelongsTo
    {
        return $this->belongsTo(Mission::class);
    }

    /** @return BelongsTo<User, $this> */
    public function author(): BelongsTo
    {
        return $this->belongsTo(User::class, 'author_id');
    }
}
