<?php

namespace Database\Seeders;

use App\Modules\Identity\Domain\Enums\ProviderProfileStatus;
use App\Modules\Identity\Infrastructure\Models\ProviderProfile;
use App\Modules\Identity\Infrastructure\Models\User;
use Illuminate\Database\Seeder;

/**
 * Comptes de démonstration — alignés sur les mocks MSW du frontend
 * (frontend/src/mocks/db.ts). Mot de passe commun : Demo#2026.
 * OTP simulé : 000000 (config relais.otp.code).
 */
class DemoUsersSeeder extends Seeder
{
    public function run(): void
    {
        $password = 'Demo#2026';

        $mk = function (string $pseudonym, string $email, string $role, string $status) use ($password): User {
            return User::updateOrCreate(
                ['email' => $email],
                [
                    'pseudonym' => $pseudonym,
                    'password' => $password, // cast « hashed »
                    'role' => $role,
                    'status' => $status,
                    'email_verified_at' => now(),
                    'terms_accepted_at' => now(),
                ],
            );
        };

        $mk('Afi', 'client@demo.test', 'client', 'active');
        $mk('Kofi', 'livreur@demo.test', 'provider', 'active');
        $mk('Mariam', 'prestataire@demo.test', 'provider', 'active');
        $mk('Responsable', 'responsable@demo.test', 'manager', 'active');
        $mk('Admin', 'admin@demo.test', 'admin', 'active');

        // Intervenant fraîchement inscrit : compte et profil en attente
        // de validation par le responsable (comme dans les mocks).
        $nouveau = $mk('NewIntervenant', 'intervenant@demo.test', 'provider', 'pending');

        ProviderProfile::updateOrCreate(
            ['user_id' => $nouveau->id],
            [
                'kind' => 'livreur',
                'city' => 'Lomé',
                'fictive_doc_path' => null,
                'status' => ProviderProfileStatus::Pending,
            ],
        );
    }
}
