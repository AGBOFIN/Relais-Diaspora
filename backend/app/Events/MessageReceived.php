<?php

namespace App\Events;

use App\Modules\Messaging\Infrastructure\Models\Message;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcast;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

/** Un message a été posté dans la mission (contenu non diffusé : re-fetch API). */
class MessageReceived implements ShouldBroadcast
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    public function __construct(public readonly Message $message) {}

    /** @return array<int, PrivateChannel> */
    public function broadcastOn(): array
    {
        return [new PrivateChannel("mission.{$this->message->mission_id}")];
    }

    public function broadcastAs(): string
    {
        return 'MessageReceived';
    }

    /** @return array<string, mixed> */
    public function broadcastWith(): array
    {
        return [
            'message_id' => $this->message->id,
            'mission_id' => $this->message->mission_id,
        ];
    }
}
