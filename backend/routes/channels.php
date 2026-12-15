<?php

use App\Modules\Requests\Infrastructure\Models\Mission;
use Illuminate\Support\Facades\Broadcast;

Broadcast::channel('App.Models.User.{id}', function ($user, $id) {
    return (string) $user->id === (string) $id;
});

// Canal mission.{id} : réservé aux deux participants (client + intervenant).
Broadcast::channel('mission.{id}', function ($user, $id) {
    $mission = Mission::find($id);

    return $mission !== null
        && ($mission->client_id === $user->id || $mission->provider_id === $user->id);
});
