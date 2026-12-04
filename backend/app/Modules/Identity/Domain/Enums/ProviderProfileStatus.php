<?php

namespace App\Modules\Identity\Domain\Enums;

/**
 * Statut de validation d'un profil intervenant (ProviderProfile.status).
 */
enum ProviderProfileStatus: string
{
    case Pending = 'pending';
    case Validated = 'validated';
    case Rejected = 'rejected';
}
