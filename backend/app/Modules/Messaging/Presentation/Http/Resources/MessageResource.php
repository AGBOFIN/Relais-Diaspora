<?php

namespace App\Modules\Messaging\Presentation\Http\Resources;

use App\Modules\Messaging\Infrastructure\Models\Message;
use Illuminate\Http\Request as HttpRequest;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Message (schéma Message du contrat). `is_mine` dépend du lecteur ;
 * `sender_pseudonym` est le SEUL identifiant exposé (jamais d'e-mail
 * ni de téléphone).
 *
 * @mixin Message
 */
class MessageResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(HttpRequest $request): array
    {
        return [
            'id' => $this->id,
            'sender_pseudonym' => $this->sender?->pseudonym,
            'is_mine' => $request->user()?->id === $this->sender_id,
            'body' => $this->body,
            'masked' => $this->masked,
            'created_at' => $this->created_at?->toISOString(),
        ];
    }
}
