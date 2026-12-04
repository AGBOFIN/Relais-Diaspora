<?php

namespace App\Modules\Requests\Application\Actions;

use App\Modules\Identity\Infrastructure\Models\User;
use App\Modules\Requests\Domain\Enums\MissionStatus;
use App\Modules\Requests\Domain\Enums\MissionStepKind;
use App\Modules\Requests\Domain\Enums\OfferStatus;
use App\Modules\Requests\Domain\Enums\RequestStatus;
use App\Modules\Requests\Domain\Exceptions\OfferNotFoundException;
use App\Modules\Requests\Domain\Exceptions\RequestAlreadyAttributedException;
use App\Modules\Requests\Infrastructure\Models\Mission;
use App\Modules\Requests\Infrastructure\Models\Offer;
use App\Modules\Requests\Infrastructure\Models\Request;
use Illuminate\Support\Facades\DB;

/**
 * Le client choisit une offre → la demande passe `attributed`, l'offre
 * `chosen`, les autres `rejected`, et une mission `attribuee` est créée
 * avec sa frise initiale (publiée + attribuée), comme le mock frontend.
 *
 * Tout se fait dans une transaction avec verrou sur la demande : deux
 * clics simultanés ne peuvent pas créer deux missions (request_id unique).
 */
class ChooseOffer
{
    public function execute(User $client, Request $request, string $offerId): Mission
    {
        return DB::transaction(function () use ($client, $request, $offerId) {
            $locked = Request::whereKey($request->id)->lockForUpdate()->firstOrFail();

            // Demande déjà attribuée ou clôturée → 409 (contrat).
            if ($locked->mission()->exists() || $locked->status !== RequestStatus::Published) {
                throw new RequestAlreadyAttributedException;
            }

            $offer = Offer::whereKey($offerId)
                ->where('request_id', $locked->id)
                ->first();

            if ($offer === null || $offer->status !== OfferStatus::Proposed) {
                throw new OfferNotFoundException;
            }

            // Offre choisie, autres rejetées.
            $offer->forceFill(['status' => OfferStatus::Chosen])->save();
            Offer::where('request_id', $locked->id)
                ->whereKeyNot($offer->id)
                ->where('status', OfferStatus::Proposed)
                ->update(['status' => OfferStatus::Rejected]);

            $locked->forceFill(['status' => RequestStatus::Attributed])->save();

            $mission = Mission::create([
                'request_id' => $locked->id,
                'client_id' => $client->id,
                'provider_id' => $offer->provider_id,
                'offer_id' => $offer->id,
                'status' => MissionStatus::Attribuee,
                'title' => $locked->title,
                'type' => $locked->type,
                'price_xof' => $offer->price_xof,
            ]);

            // Frise initiale : demande publiée puis offre attribuée.
            $mission->steps()->create([
                'kind' => MissionStepKind::Published,
                'note' => 'Demande publiée',
                'created_at' => $locked->created_at,
            ]);
            $mission->steps()->create([
                'kind' => MissionStepKind::Attributed,
                'note' => 'Offre de '.$offer->provider->pseudonym.' acceptée',
            ]);

            return $mission->load(['request.items', 'client', 'provider', 'steps']);
        });
    }
}
