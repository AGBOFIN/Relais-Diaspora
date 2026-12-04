<?php

namespace App\Modules\Identity\Domain\Enums;

/**
 * Rôles du contrat OpenAPI (components.schemas.Role).
 */
enum UserRole: string
{
    case Client = 'client';
    case Provider = 'provider';
    case Manager = 'manager';
    case Admin = 'admin';

    /** Rôles autorisés sur les endpoints d'administration (`/manager/*`). */
    public function canAccessBackoffice(): bool
    {
        return $this === self::Manager || $this === self::Admin;
    }
}
