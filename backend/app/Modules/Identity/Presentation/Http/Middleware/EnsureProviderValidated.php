<?php

namespace App\Modules\Identity\Presentation\Http\Middleware;

use App\Modules\Identity\Domain\Enums\ProviderProfileStatus;
use App\Modules\Identity\Domain\Enums\UserRole;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Réserve les routes « métier » (missions, offres, preuves…) aux
 * intervenants dont le profil est VALIDÉ par un responsable.
 *
 * - Les clients, managers et admins ne sont pas concernés (passent).
 * - Un provider sans profil, `pending` ou `rejected` reçoit un 403.
 *
 * À brancher sur les routes des lots suivants :
 *   ->middleware(['auth:sanctum', 'provider.validated'])
 */
class EnsureProviderValidated
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        // Seul le rôle provider est soumis à cette règle.
        if ($user === null || $user->role !== UserRole::Provider) {
            return $next($request);
        }

        $status = $user->providerProfile?->status;

        if ($status !== ProviderProfileStatus::Validated) {
            return response()->json([
                'message' => 'Votre profil intervenant doit être validé par un responsable.',
            ], Response::HTTP_FORBIDDEN);
        }

        return $next($request);
    }
}
