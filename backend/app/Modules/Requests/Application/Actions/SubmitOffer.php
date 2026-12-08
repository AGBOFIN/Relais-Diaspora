<?php

namespace App\Modules\Requests\Application\Actions;

use App\Modules\Identity\Infrastructure\Models\User;
use App\Modules\Requests\Domain\Enums\OfferStatus;
use App\Modules\Requests\Domain\Enums\RequestStatus;
use App\Modules\Requests\Domain\Exceptions\OfferAlreadyExistsException;
use App\Modules\Requests\Domain\Exceptions\RequestAlreadyAttributedException;
use App\Modules\Requests\Domain\Services\ContactDetector;
use App\Modules\Requests\Infrastructure\Models\Offer;
use App\Modules\Requests\Infrastructure\Models\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Enregistre l'offre d'un intervenant sur une demande ouverte.
 * L'unicité (une offre par intervenant et par demande) est garantie
 * par l'index unique SQL — la vérification applicative donne le 409
 * propre du contrat avant de toucher la base.
 */
class SubmitOffer
{
    public function __construct(
        private readonly ContactDetector $contactDetector,
    ) {}

    /**
     * @param  array{price_xof: int, delay_hours: int, note?: ?string}  $data
     */
    public function execute(User $provider, Request $request, array $data): Offer
    {
        if (! $request->status->acceptsOffers()) {
            throw new RequestAlreadyAttributedException;
        }

        // La note est un texte libre : coordonnées → 422 (comme la
        // description de demande), signal faible → conservé + alerte.
        if (isset($data['note']) && is_string($data['note']) && trim($data['note']) !== '') {
            $detection = $this->contactDetector->inspect(
                $provider, null, $data['note'], 'offer',
            );

            if ($detection->blocked) {
                throw ValidationException::withMessages([
                    'note' => ['Les coordonnées ne sont pas autorisées sur la plateforme.'],
                ]);
            }
        }

        return DB::transaction(function () use ($provider, $request, $data) {
            // Verrou ligne : deux requêtes simultanées ne créent pas deux offres.
            $locked = Request::whereKey($request->id)->lockForUpdate()->firstOrFail();

            if ($locked->status !== RequestStatus::Published) {
                throw new RequestAlreadyAttributedException;
            }

            $exists = Offer::where('request_id', $request->id)
                ->where('provider_id', $provider->id)
                ->exists();

            if ($exists) {
                throw new OfferAlreadyExistsException;
            }

            return Offer::create([
                'request_id' => $request->id,
                'provider_id' => $provider->id,
                'price_xof' => $data['price_xof'],
                'delay_hours' => $data['delay_hours'],
                'note' => $data['note'] ?? null,
                'status' => OfferStatus::Proposed,
            ]);
        });
    }
}
