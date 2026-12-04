<?php

namespace App\Modules\Requests\Domain\Policies;

use App\Modules\Identity\Domain\Enums\UserRole;
use App\Modules\Identity\Infrastructure\Models\User;
use App\Modules\Requests\Domain\Enums\RequestStatus;
use App\Modules\Requests\Infrastructure\Models\Request;

/**
 * Droits sur une demande — rôle ET objet :
 * - client : voit et gère uniquement SES demandes ;
 * - provider : voit les demandes `published` (ouvertes) seulement ;
 * - manager/admin : tout (modération).
 */
class RequestPolicy
{
    /** Liste : tout utilisateur authentifié passe (le filtrage est dans ListRequests). */
    public function viewAny(User $user): bool
    {
        return true;
    }

    public function view(User $user, Request $request): bool
    {
        return match ($user->role) {
            UserRole::Client => $request->client_id === $user->id,
            UserRole::Provider => $request->status === RequestStatus::Published,
            UserRole::Manager, UserRole::Admin => true,
        };
    }

    /** Publier une demande : réservé aux clients. */
    public function create(User $user): bool
    {
        return $user->role === UserRole::Client;
    }

    /**
     * Choisir une offre : le propriétaire de la demande. Le statut
     * « encore ouverte » est vérifié par l'action → 409 du contrat,
     * pas un 403 (le droit, lui, est bien « propriétaire »).
     */
    public function chooseOffer(User $user, Request $request): bool
    {
        return $user->role === UserRole::Client
            && $request->client_id === $user->id;
    }
}
