<?php

namespace App\Modules\Identity\Presentation\Http\Controllers;

use App\Modules\Identity\Infrastructure\Models\UserNotification;
use App\Modules\Identity\Presentation\Http\Resources\NotificationResource;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request as HttpRequest;

/**
 * Notifications de l'utilisateur connecté : liste (non lues d'abord),
 * lecture unitaire et tout-marquer-comme-lu.
 */
class NotificationController
{
    /** GET /notifications → { data: Notification[] } */
    public function index(HttpRequest $request): JsonResponse
    {
        $notifications = UserNotification::where('user_id', $request->user()->id)
            ->orderByRaw('read_at IS NOT NULL')
            ->latest()
            ->limit(100)
            ->get();

        return response()->json([
            'data' => NotificationResource::collection($notifications)->resolve($request),
        ]);
    }

    /** POST /notifications/{notification}/read → Notification */
    public function markRead(HttpRequest $request, UserNotification $notification): JsonResponse
    {
        abort_unless($notification->user_id === $request->user()->id, 403);

        if ($notification->read_at === null) {
            $notification->forceFill(['read_at' => now()])->save();
        }

        return response()->json(
            NotificationResource::make($notification)->resolve($request),
        );
    }

    /** POST /notifications/read-all → { marked: int } */
    public function markAllRead(HttpRequest $request): JsonResponse
    {
        $marked = UserNotification::where('user_id', $request->user()->id)
            ->whereNull('read_at')
            ->update(['read_at' => now()]);

        return response()->json(['marked' => $marked]);
    }
}
