<?php

namespace App\Modules\Identity\Domain\Enums;

/**
 * Types d'intervenants acceptés par le contrat (ProviderProfileCreate.kind).
 */
enum ProviderKind: string
{
    case Livreur = 'livreur';
    case Prestataire = 'prestataire';
    case Gardien = 'gardien';
}
