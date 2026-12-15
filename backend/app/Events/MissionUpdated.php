<?php

namespace App\Events;

use App\Modules\Requests\Infrastructure\Models\Mission;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcast;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

/**
 * La mission a changé (étape, offre choisie, annulation…) :
 * le frontend ré-invalide ses queries `missions`/`messages`/`payments`.
 * Payload minimal — le client recharge les données par l'API.
 */
class MissionUpdated implements ShouldBroadcast
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    public function __construct(public readonly Mission $mission) {}

    /** @return array<int, PrivateChannel> */
    public function broadcastOn(): array
    {
        return [new PrivateChannel("mission.{$this->mission->id}")];
    }

    public function broadcastAs(): string
    {
        return 'MissionUpdated';
    }

    /** @return array<string, mixed> */
    public function broadcastWith(): array
    {
        return [
            'mission_id' => $this->mission->id,
            'status' => $this->mission->status->value,
        ];
    }
}
