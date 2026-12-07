<?php

namespace App\Modules\Identity\Presentation\Http\Controllers;

use App\Modules\Identity\Infrastructure\Models\User;
use App\Modules\Identity\Presentation\Http\Resources\UserResource;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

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
}
