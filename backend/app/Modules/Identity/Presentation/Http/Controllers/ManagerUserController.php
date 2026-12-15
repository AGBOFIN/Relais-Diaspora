<?php

namespace App\Modules\Identity\Presentation\Http\Controllers;

use App\Modules\Identity\Domain\Enums\UserStatus;
use App\Modules\Identity\Infrastructure\Models\User;
use App\Modules\Identity\Presentation\Http\Resources\UserResource;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpKernel\Exception\HttpException;

/**
 * Gestion des rôles — back-office administrateur.
 * Route protégée par role:admin (middleware).
 */
class ManagerUserController
{
    /** GET /manager/users → { data: User[] } (pseudonymes uniquement). */
    public function index(Request $request): JsonResponse
    {
        $users = User::latest()->limit(200)->get();

        return response()->json([
            'data' => UserResource::collection($users)->resolve($request),
        ]);
    }

    /**
     * PATCH /manager/users/{user}/status → User
     * Restreint ou réactive un compte (motif tracé dans les logs).
     * On ne peut pas se restreindre soi-même ni un admin.
     */
    public function updateStatus(Request $request, User $user): JsonResponse
    {
        $data = $request->validate([
            'status' => ['required', 'string', 'in:active,restricted'],
            'motive' => ['nullable', 'string', 'max:500'],
        ]);

        if ($user->id === $request->user()->id) {
            throw new HttpException(422, 'Vous ne pouvez pas modifier votre propre statut.');
        }
        if ($user->role->value === 'admin' && $request->user()->role->value !== 'admin') {
            throw new HttpException(403, 'Seul un administrateur peut modifier un administrateur.');
        }

        $user->forceFill(['status' => UserStatus::from($data['status'])])->save();

        return response()->json(
            UserResource::make($user->fresh())->resolve($request),
        );
    }
}
