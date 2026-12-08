<?php

namespace App\Modules\Identity\Application\Actions;

use App\Modules\Identity\Domain\Enums\UserRole;
use App\Modules\Identity\Domain\Enums\UserStatus;
use App\Modules\Identity\Infrastructure\Models\AuthChallenge;
use App\Modules\Identity\Infrastructure\Models\User;

/**
 * Inscription : crée le compte en `pending` puis émet un défi OTP.
 * Le rôle effectif vient de `role_hint` (client par défaut, provider possible).
 */
class RegisterUser
{
    public function __construct(private readonly IssueAuthChallenge $issueChallenge) {}

    /**
     * @param  array{pseudonym: string, email: string, phone?: ?string, password: string, role_hint?: ?string}  $data
     * @return array{0: User, 1: AuthChallenge}
     */
    public function execute(array $data): array
    {
        $role = ($data['role_hint'] ?? null) === UserRole::Provider->value
            ? UserRole::Provider
            : UserRole::Client;

        $user = User::create([
            'pseudonym' => $data['pseudonym'],
            'email' => $data['email'],
            'phone' => $data['phone'] ?? null,
            'password' => $data['password'], // haché par le cast « hashed »
            'role' => $role,
            'status' => UserStatus::Pending,
            // Preuve d'acceptation des règles (interdiction des contacts)
            'terms_accepted_at' => now(),
        ]);

        return [$user, $this->issueChallenge->execute($user)];
    }
}
