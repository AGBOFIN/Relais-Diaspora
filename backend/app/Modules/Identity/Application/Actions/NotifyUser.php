<?php

namespace App\Modules\Identity\Application\Actions;

use App\Events\NotificationCreated;
use App\Modules\Identity\Infrastructure\Models\User;
use App\Modules\Identity\Infrastructure\Models\UserNotification;

/**
 * Crée une notification persistée pour un utilisateur et la diffuse
 * en temps réel (`.NotificationCreated` sur son canal privé).
 * Utilisé par tous les modules (étapes, offres, messages, paiements…).
 */
class NotifyUser
{
    public function execute(
        User $user,
        string $type,
        string $title,
        string $body,
        ?string $link = null,
    ): UserNotification {
        $notification = UserNotification::create([
            'user_id' => $user->id,
            'type' => $type,
            'title' => $title,
            'body' => $body,
            'link' => $link,
        ]);

        NotificationCreated::dispatch($notification);

        return $notification;
    }
}
