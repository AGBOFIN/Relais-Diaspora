<?php

namespace App\Modules\Identity\Infrastructure\Models;

use App\Modules\Identity\Domain\Enums\UserRole;
use App\Modules\Identity\Domain\Enums\UserStatus;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Carbon;
use Laravel\Sanctum\HasApiTokens;

/**
 * Compte utilisateur. L'e-mail et le téléphone ne sont JAMAIS exposés par
 * l'API : seuls le pseudonyme, le rôle et le statut sortent (UserResource).
 *
 * @property string $id
 * @property string $pseudonym
 * @property string $email
 * @property string|null $pending_email
 * @property string|null $phone
 * @property UserRole $role
 * @property UserStatus $status
 * @property string|null $avatar_url
 * @property string|null $rating_avg
 * @property Carbon|null $email_verified_at
 * @property Carbon|null $terms_accepted_at
 * @property-read Collection<int, AuthChallenge> $authChallenges
 * @property-read ProviderProfile|null $providerProfile
 */
#[Fillable([
    'pseudonym', 'email', 'phone', 'password', 'role', 'status',
    'avatar_url', 'rating_avg', 'email_verified_at', 'terms_accepted_at',
])]
#[Hidden(['password', 'remember_token', 'email', 'phone'])]
class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory, HasUuids, Notifiable;

    /**
     * Le modèle vit dans un module : la convention de nommage des factories
     * ne le devine pas, on le déclare explicitement.
     *
     * @return Factory<User>
     */
    protected static function newFactory(): Factory
    {
        return UserFactory::new();
    }

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'terms_accepted_at' => 'datetime',
            'password' => 'hashed',
            'role' => UserRole::class,
            'status' => UserStatus::class,
            'rating_avg' => 'decimal:2',
        ];
    }

    /** @return HasMany<AuthChallenge, $this> */
    public function authChallenges(): HasMany
    {
        return $this->hasMany(AuthChallenge::class);
    }

    /** @return HasOne<ProviderProfile, $this> */
    public function providerProfile(): HasOne
    {
        return $this->hasOne(ProviderProfile::class);
    }
}
