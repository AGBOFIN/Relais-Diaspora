<?php

namespace App\Modules\Requests\Domain\Exceptions;

use App\Modules\Requests\Domain\Enums\MissionStatus;
use DomainException;

/**
 * Transition de statut de mission non prévue par la machine à états
 * (HTTP 409 : l'état courant rend l'opération impossible).
 */
class InvalidMissionTransitionException extends DomainException
{
    public function __construct(
        public readonly MissionStatus $from,
        public readonly MissionStatus $to,
    ) {
        parent::__construct(
            "Transition de mission impossible : {$from->value} → {$to->value}.",
        );
    }
}
