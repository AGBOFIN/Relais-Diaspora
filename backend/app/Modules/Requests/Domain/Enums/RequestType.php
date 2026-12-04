<?php

namespace App\Modules\Requests\Domain\Enums;

/**
 * Type de demande (components.schemas.RequestType du contrat).
 */
enum RequestType: string
{
    case Course = 'course';
    case Service = 'service';
    case Maison = 'maison';
    case Construction = 'construction';
}
