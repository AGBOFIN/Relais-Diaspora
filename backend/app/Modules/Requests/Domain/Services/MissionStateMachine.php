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
        // Un litige peut éclater à tout moment avant la livraison
        // (non-paiement, contestation) — le cahier des charges ne
        // prévoit que en_cours → litige, on l'étend aux états amont.
        'attribuee' => [MissionStatus::EnCours, MissionStatus::Annulee, MissionStatus::Litige],
        // en cours → preuve déposée, annulée ou litige.
        'en_cours' => [MissionStatus::PreuveDeposee, MissionStatus::Annulee, MissionStatus::Litige],
        // preuve déposée → en route (livraison), annulée ou litige.
        'preuve_deposee' => [MissionStatus::EnRoute, MissionStatus::Annulee, MissionStatus::Litige],
        // en route → livrée, annulée ou litige.
        'en_route' => [MissionStatus::Livree, MissionStatus::Annulee, MissionStatus::Litige],
        // livrée → confirmée (double confirmation) ou litige.
        'livree' => [MissionStatus::Confirmee, MissionStatus::Litige],
        // litige → soldé par un responsable : retour en cours, clôture
        // (décision « pay ») ou annulation (décision « refund »).
        'litige' => [MissionStatus::EnCours, MissionStatus::Confirmee, MissionStatus::Annulee],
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

    /**
     * `$to` est-il ATTEIGNABLE depuis `$from` en suivant les transitions
     * autorisées (chemin possibly multi-étapes) ? Utilisé quand un
     * événement externe impose un état sans décrire les étapes
     * intermédiaires (ex. code de remise → livrée depuis en_cours).
     */
    public static function canReach(MissionStatus $from, MissionStatus $to): bool
    {
        if ($from === $to) {
            return true;
        }

        $visited = [$from->value => true];
        $queue = [$from];

        while ($queue !== []) {
            $current = array_shift($queue);
            foreach (self::TRANSITIONS[$current->value] ?? [] as $next) {
                if ($next === $to) {
                    return true;
                }
                if (! isset($visited[$next->value])) {
                    $visited[$next->value] = true;
                    $queue[] = $next;
                }
            }
        }

        return false;
    }
}
