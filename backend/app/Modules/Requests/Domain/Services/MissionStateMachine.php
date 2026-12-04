<?php

namespace App\Modules\Requests\Domain\Services;

use App\Modules\Requests\Domain\Enums\MissionStatus;
use App\Modules\Requests\Domain\Exceptions\InvalidMissionTransitionException;

/**
 * Machine à états des missions : centralise les transitions autorisées.
 *
 * Le LOT 2 n'utilise que la création (`attribuee`) et l'annulation ;
 * la table complète est déjà déclarée pour les lots suivants
 * (preuves, livraison, confirmation, litige) — toute transition absente
 * de la table est refusée par construction.
 */
final class MissionStateMachine
{
    /**
     * Transitions autorisées, par statut de départ.
     *
     * @var array<string, list<MissionStatus>>
     */
    private const TRANSITIONS = [
        // attribuée → en cours (le prestataire démarre) ou annulée.
        'attribuee' => [MissionStatus::EnCours, MissionStatus::Annulee],
        // en cours → preuve déposée ou annulée.
        'en_cours' => [MissionStatus::PreuveDeposee, MissionStatus::Annulee],
        // preuve déposée → en route (livraison) ou annulée.
        'preuve_deposee' => [MissionStatus::EnRoute, MissionStatus::Annulee],
        // en route → livrée ou annulée.
        'en_route' => [MissionStatus::Livree, MissionStatus::Annulee],
        // livrée → confirmée (double confirmation) ou litige.
        'livree' => [MissionStatus::Confirmee, MissionStatus::Litige],
        // litige → soldé par un responsable (retour en cours ou clôture).
        'litige' => [MissionStatus::EnCours, MissionStatus::Annulee],
        // États terminaux : aucune sortie.
        'confirmee' => [],
        'annulee' => [],
    ];

    /** Une transition est-elle autorisée ? */
    public static function canTransition(MissionStatus $from, MissionStatus $to): bool
    {
        return in_array($to, self::TRANSITIONS[$from->value] ?? [], true);
    }

    /**
     * Applique une transition ou lève une exception métier.
     *
     * @throws InvalidMissionTransitionException
     */
    public static function transition(MissionStatus $from, MissionStatus $to): MissionStatus
    {
        if (! self::canTransition($from, $to)) {
            throw new InvalidMissionTransitionException($from, $to);
        }

        return $to;
    }
}
