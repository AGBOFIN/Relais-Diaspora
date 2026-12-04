<?php

namespace App\Modules\Requests\Domain\Policies;

use App\Modules\Identity\Domain\Enums\UserRole;
use App\Modules\Identity\Infrastructure\Models\User;
use App\Modules\Requests\Infrastructure\Models\Request;

/**
 * Droits sur les offres d'une demande.
 * - Lister : mêmes règles de visibilité que la demande elle-même ;
 * - Proposer : intervenant (le profil validé est exigé en plus par le
 *   middleware `provider.validated`) sur une demande ouverte.
 */
class OfferPolicy
{
    public function viewAny(User $user, Request $request): bool
    {
        return app(RequestPolicy::class)->view($user, $request);
    }

    /**
     * Proposer une offre : rôle intervenant (le profil validé est exigé
     * par le middleware `provider.validated`). Le statut « demande
     * ouverte » est vérifié par l'action → 409, pas un 403.
     */
    public function create(User $user, Request $request): bool
    {
        return $user->role === UserRole::Provider;
    }
}
