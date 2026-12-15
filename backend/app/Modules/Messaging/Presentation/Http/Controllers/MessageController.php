<?php

namespace App\Modules\Messaging\Presentation\Http\Controllers;

use App\Events\MessageReceived;
use App\Modules\Identity\Application\Actions\NotifyUser;
use App\Modules\Messaging\Application\Actions\ListMessages;
use App\Modules\Messaging\Application\Actions\PostMessage;
use App\Modules\Messaging\Presentation\Http\Resources\MessageResource;
use App\Modules\Requests\Infrastructure\Models\Mission;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request as HttpRequest;
use Illuminate\Support\Facades\Gate;

/**
 * Messages d'une mission : historique paginé (`before`) + envoi
 * avec masquage automatique des coordonnées.
 */
class MessageController
{
    /** GET /missions/{mission}/messages → { data: Message[] } */
    public function index(HttpRequest $request, Mission $mission, ListMessages $list): JsonResponse
    {
        Gate::authorize('view', $mission);

        $before = $request->validate([
            'before' => ['sometimes', 'uuid'],
        ])['before'] ?? null;

        $messages = $list->execute($mission, $before);

        return response()->json([
            'data' => MessageResource::collection($messages)->resolve($request),
        ]);
    }

    /** POST /missions/{mission}/messages → Message 201 (ou masqué) */
    public function store(HttpRequest $request, Mission $mission, PostMessage $post): JsonResponse
    {
        Gate::authorize('message', $mission);

        $data = $request->validate([
            'body' => ['required', 'string', 'min:1', 'max:2000'],
        ]);

        $message = $post->execute($request->user(), $mission, $data['body']);

        MessageReceived::dispatch($message);

        // Notifie l'autre participant (jamais l'expéditeur).
        $recipient = $mission->client_id === $request->user()->id
            ? $mission->provider
            : $mission->client;
        if ($recipient !== null) {
            app(NotifyUser::class)->execute(
                $recipient,
                'message',
                'Nouveau message',
                "{$request->user()->pseudonym} vous a écrit sur « {$mission->request?->title} ».",
                "/missions/{$mission->id}",
            );
        }

        return response()->json(
            MessageResource::make($message)->resolve($request),
            201,
        );
    }
}
