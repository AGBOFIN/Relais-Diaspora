<?php

namespace App\Modules\Identity\Presentation\Http\Middleware;

use App\Modules\Identity\Domain\Enums\UserRole;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Restreint une route à certains rôles : `->middleware('role:manager,admin')`.
 * Réponse 403 conforme au contrat (« Rôle responsable requis »).
 */
class EnsureRole
{
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $user = $request->user();

        // Le rôle est stocké en base sous forme de chaîne du contrat.
        $allowed = array_map(
            fn (string $role) => UserRole::tryFrom($role),
            $roles,
        );

        if ($user === null || ! in_array($user->role, $allowed, true)) {
            return response()->json([
                'message' => 'Action non autorisée pour ce rôle.',
            ], Response::HTTP_FORBIDDEN);
        }

        return $next($request);
    }
}
