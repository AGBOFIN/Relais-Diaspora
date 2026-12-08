<?php

namespace App\Modules\Identity\Application\Actions;

use App\Modules\Identity\Infrastructure\Models\PushSubscription;
use App\Modules\Identity\Infrastructure\Models\User;
use App\Modules\Requests\Domain\Enums\MissionStatus;
use App\Modules\Requests\Domain\Enums\OfferStatus;
use App\Modules\Requests\Domain\Enums\RequestStatus;
use App\Modules\Requests\Infrastructure\Models\Mission;
use App\Modules\Requests\Infrastructure\Models\Offer;
use App\Modules\Requests\Infrastructure\Models\Request as ServiceRequest;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Symfony\Component\HttpKernel\Exception\HttpException;

/**
 * DELETE /auth/me — suppression de compte (loi togolaise 2019-014).
 *
 * REFUS 409 tant que l'utilisateur a :
 *   - une mission non clôturée (client ou fournisseur) — statuts
 *     terminaux exclus : confirmee, annulee ;
 *   - une demande publiée (il peut encore recevoir des offres).
 *
 * EFFACEMENT : anonymisation, pas suppression de ligne. Toutes les FK
 * utilisateur sont en cascadeOnDelete : détruire la ligne effacerait les
 * missions, paiements, messages et avis de l'AUTRE partie — inacceptable
 * pour un marché à deux. On efface donc les données personnelles et on
 * pseudonymise le compte :
 *   - pseudonyme → « Utilisateur supprimé » (remplace partout, avis inclus) ;
 *   - e-mail → alias unique @deleted.local, pending_email → null ;
 *   - téléphone → null ; mot de passe → aléatoire ; jetons → révoqués ;
 *   - avatar (fichier + chemin), profil intervenant (document fictif inclus),
 *     défis OTP et abonnements push → supprimés.
 * `email_verified_at` est CONSERVÉ : PruneUnverifiedUsers supprimerait la
 * ligne anonymisée (created_at > 24 h) et ses cascades détruisent
 * l'historique de l'autre partie.
 */
class DeleteAccount
{
    public function execute(User $user): void
    {
        $hasActiveMission = Mission::query()
            ->where(fn ($q) => $q
                ->where('client_id', $user->id)
                ->orWhere('provider_id', $user->id))
            ->whereNotIn('status', [
                MissionStatus::Confirmee->value,
                MissionStatus::Annulee->value,
            ])
            ->exists();

        $hasPublishedRequest = ServiceRequest::query()
            ->where('client_id', $user->id)
            ->where('status', RequestStatus::Published->value)
            ->exists();

        if ($hasActiveMission || $hasPublishedRequest) {
            throw new HttpException(
                409,
                'Suppression impossible : une mission est en cours ou une demande est publiée.',
            );
        }

        DB::transaction(function () use ($user): void {
            // Fichiers privés d'abord (hors transaction, sans risque).
            $avatarPath = $user->avatar_url;
            $docPath = $user->providerProfile?->fictive_doc_path;

            if (is_string($avatarPath) && $avatarPath !== '') {
                Storage::disk('private')->delete($avatarPath);
            }
            if (is_string($docPath) && $docPath !== '') {
                Storage::disk('private')->delete($docPath);
            }

            // Offres encore proposées : retirées pour qu'un client ne
            // puisse pas attribuer une mission à un compte anonymisé.
            Offer::query()
                ->where('provider_id', $user->id)
                ->where('status', OfferStatus::Proposed->value)
                ->update(['status' => OfferStatus::Withdrawn->value]);

            // Données personnelles liées : profil intervenant, défis OTP,
            // push, jetons Sanctum.
            $user->providerProfile?->delete();
            $user->authChallenges()->delete();
            PushSubscription::query()->where('user_id', $user->id)->delete();
            $user->tokens()->delete();

            // Anonymisation : plus aucune donnée personnelle récupérable.
            // Le cast 'hashed' hache la valeur aléatoire à l'enregistrement.
            $user->forceFill([
                'pseudonym' => 'Utilisateur supprimé',
                'email' => 'supprime-'.Str::uuid()->toString().'@deleted.local',
                'phone' => null,
                'pending_email' => null,
                'password' => Str::random(64),
                'avatar_url' => null,
                'remember_token' => null,
            ])->save();
        });
    }
}
