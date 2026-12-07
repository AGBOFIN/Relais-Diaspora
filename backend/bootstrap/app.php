<?php

use App\Modules\Requests\Domain\Exceptions\InvalidDeliveryCodeException;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        channels: __DIR__.'/../routes/channels.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        // API-only : aucune route « login » web n'existe. Sans ce callback,
        // une requête sans Accept: application/json déclencherait
        // route('login') et planterait en 500 au lieu de répondre 401.
        $middleware->redirectGuestsTo(fn () => null);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );

        // Message d'authentification conforme aux mocks (« Non authentifié. »).
        $exceptions->render(function (AuthenticationException $e, Request $request) {
            if ($request->is('api/*')) {
                return response()->json(['message' => 'Non authentifié.'], 401);
            }
        });

        // Code de remise invalide : le corps doit contenir attempts_left
        // (format Error du contrat), pas seulement le message.
        $exceptions->render(function (InvalidDeliveryCodeException $e, Request $request) {
            if ($request->is('api/*')) {
                return response()->json([
                    'message' => $e->getMessage(),
                    'attempts_left' => $e->attemptsLeft,
                ], 422);
            }
        });
    })->create();
