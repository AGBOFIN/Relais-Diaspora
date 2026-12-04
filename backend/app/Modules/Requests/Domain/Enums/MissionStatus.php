<?php

namespace App\Modules\Requests\Domain\Enums;

/**
 * Statut d'une mission (components.schemas.MissionStatus du contrat).
 * Valeurs en français, calquées sur le vocabulaire métier.
 */
enum MissionStatus: string
{
    case Attribuee = 'attribuee';
    case EnCours = 'en_cours';
    case PreuveDeposee = 'preuve_deposee';
    case EnRoute = 'en_route';
    case Livree = 'livree';
    case Confirmee = 'confirmee';
    case Annulee = 'annulee';
    case Litige = 'litige';
}
