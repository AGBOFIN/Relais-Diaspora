<?php

namespace App\Modules\Identity\Application\Actions;

use App\Modules\Identity\Domain\Enums\ProviderProfileStatus;
use App\Modules\Identity\Domain\Enums\UserStatus;
use App\Modules\Identity\Infrastructure\Models\ProviderProfile;
use App\Modules\Identity\Infrastructure\Models\User;

/**
 * Décision du responsable sur un profil intervenant.
 * « validated » active aussi le compte utilisateur (pending → active).
 */
class ValidateProviderProfile
{
    public function execute(
        ProviderProfile $profile,
        User $manager,
        ProviderProfileStatus $decision,
        ?string $motive,
    ): ProviderProfile {
        $profile->forceFill([
            'status' => $decision,
            'validated_by' => $manager->id,
            'validated_at' => $decision === ProviderProfileStatus::Validated ? now() : null,
            'decision_motive' => $motive,
        ])->save();

        if ($decision === ProviderProfileStatus::Validated) {
            $profile->user->forceFill(['status' => UserStatus::Active])->save();
        }

        return $profile;
    }
}
