<?php

namespace App\Modules\Identity\Domain\Services;

use App\Modules\Identity\Infrastructure\Models\User;
use App\Modules\Requests\Infrastructure\Models\Mission;
use App\Modules\Requests\Infrastructure\Models\Offer;
use App\Modules\Requests\Infrastructure\Models\Request as ServiceRequest;

/**
 * Qui peut voir la photo de profil de `owner` ?
 *
 * Autorisé : le titulaire lui-même, les rôles back-office
 * (manager/admin), et tout utilisateur qui « partage » une relation
 * avec lui :
 *   - une demande : le viewer a déposé une offre sur une demande de l'owner ;
 *   - une offre : l'owner a déposé une offre sur une demande du viewer ;
 *   - une mission : owner et viewer sont client/fournisseur de la même mission.
 *
 * Un étranger → 403. L'e-mail/téléphone ne sont jamais exposés, l'avatar
 * seul justifie ce partage.
 */
class AvatarAccess
{
    public function allows(User $viewer, User $owner): bool
    {
        if ($viewer->id === $owner->id) {
            return true;
        }

        if ($viewer->role->canAccessBackoffice()) {
            return true;
        }

        // Le viewer a offert sur une demande dont l'owner est le client.
        $sharedRequest = ServiceRequest::query()
            ->where('client_id', $owner->id)
            ->whereHas('offers', fn ($q) => $q->where('provider_id', $viewer->id))
            ->exists();

        // L'owner a offert sur une demande dont le viewer est le client.
        $sharedOffer = Offer::query()
            ->where('provider_id', $owner->id)
            ->whereHas('request', fn ($q) => $q->where('client_id', $viewer->id))
            ->exists();

        // Une mission relie un client et un fournisseur (dans un sens ou l'autre).
        $sharedMission = Mission::query()
            ->where(function ($q) use ($viewer, $owner) {
                $q->where(fn ($q2) => $q2
                    ->where('client_id', $owner->id)
                    ->where('provider_id', $viewer->id))
                    ->orWhere(fn ($q2) => $q2
                        ->where('client_id', $viewer->id)
                        ->where('provider_id', $owner->id));
            })
            ->exists();

        return $sharedRequest || $sharedOffer || $sharedMission;
    }
}
