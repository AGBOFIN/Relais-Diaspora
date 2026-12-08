<?php

namespace Database\Factories;

use App\Modules\Identity\Domain\Enums\UserRole;
use App\Modules\Identity\Domain\Enums\UserStatus;
use App\Modules\Identity\Infrastructure\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/**
 * @extends Factory<User>
 */
class UserFactory extends Factory
{
    /** @var class-string<User> */
    protected $model = User::class;

    protected static ?string $password;

    /** @return array<string, mixed> */
    public function definition(): array
    {
        return [
            'pseudonym' => fake()->unique()->userName(),
            'email' => fake()->unique()->safeEmail(),
            'phone' => null,
            'email_verified_at' => now(),
            'password' => static::$password ??= Hash::make('password'),
            'role' => UserRole::Client,
            'status' => UserStatus::Active,
            'avatar_url' => null,
            'rating_avg' => null,
            'terms_accepted_at' => now(),
            'remember_token' => Str::random(10),
        ];
    }

    public function provider(): static
    {
        return $this->state(fn () => [
            'role' => UserRole::Provider,
            'status' => UserStatus::Pending,
        ]);
    }

    public function manager(): static
    {
        return $this->state(fn () => [
            'role' => UserRole::Manager,
            'status' => UserStatus::Active,
        ]);
    }

    public function admin(): static
    {
        return $this->state(fn () => [
            'role' => UserRole::Admin,
            'status' => UserStatus::Active,
        ]);
    }
}
