<?php

namespace App\Modules\Identity\Domain\Enums;

/**
 * Statut de compte du contrat (components.schemas.User.status).
 *
 * - pending   : OTP non vérifié, ou intervenant en attente de validation
 * - active    : compte pleinement utilisable
 * - restricted: restreint par la modération (récidive de contacts)
 */
enum UserStatus: string
{
    case Pending = 'pending';
    case Active = 'active';
    case Restricted = 'restricted';
}
