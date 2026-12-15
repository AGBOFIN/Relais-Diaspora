<?php

namespace App\Events;

use App\Modules\Identity\Infrastructure\Models\UserNotification;
use App\Modules\Identity\Presentation\Http\Resources\NotificationResource;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcast;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Http\Request;
use Illuminate\Queue\SerializesModels;

/**
 * Nouvelle notification pour l'utilisateur : le frontend affiche le
 * toast + la notification navigateur sans recharger la liste.
 */
class NotificationCreated implements ShouldBroadcast
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    public function __construct(public readonly UserNotification $notification) {}

    /** @return array<int, PrivateChannel> */
    public function broadcastOn(): array
    {
        // Nom du canal déclaré dans routes/channels.php (modèle User).
        return [new PrivateChannel("App.Models.User.{$this->notification->user_id}")];
    }

    public function broadcastAs(): string
    {
        return 'NotificationCreated';
    }

    /** @return array<string, mixed> */
    public function broadcastWith(): array
    {
        return [
            'notification' => NotificationResource::make($this->notification)
                ->resolve(Request::create('/')),
        ];
    }
}
