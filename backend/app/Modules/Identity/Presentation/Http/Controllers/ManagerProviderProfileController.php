<?php

namespace App\Modules\Identity\Presentation\Http\Controllers;

use App\Modules\Identity\Application\Actions\NotifyUser;
use App\Modules\Identity\Application\Actions\ValidateProviderProfile;
use App\Modules\Identity\Domain\Enums\ProviderProfileStatus;
use App\Modules\Identity\Infrastructure\Models\ProviderProfile;
use App\Modules\Identity\Presentation\Http\Requests\ValidateProviderProfileRequest;
use App\Modules\Identity\Presentation\Http\Resources\ProviderProfileResource;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Endpoints /manager/providers/* : validation des intervenants par un
 * responsable (ou un admin). L'accès est déjà filtré par le middleware
 * `role:manager,admin` dans les routes — 403 sinon.
 */
class ManagerProviderProfileController
{
    /** GET /manager/providers → 200 { data: ProviderProfile[] } (en attente) */
    public function index(Request $request): JsonResponse
    {
        $profiles = ProviderProfile::where('status', ProviderProfileStatus::Pending)
            ->with('user')
            ->latest()
            ->get();

        return response()->json([
            'data' => $profiles
                ->map(fn (ProviderProfile $p) => ProviderProfileResource::make($p)->resolve($request))
                ->all(),
        ]);
    }

    /** POST /manager/providers/{id}/validate → 200 { message } */
    public function validate(
        ValidateProviderProfileRequest $request,
        ProviderProfile $profile,
        ValidateProviderProfile $validate,
    ): JsonResponse {
        $validated = $request->validated();

        $validate->execute(
            $profile,
            $request->user(),
            ProviderProfileStatus::from($validated['decision']),
            $validated['motive'] ?? null,
        );

        // Le candidat est informé de la décision.
        $owner = $profile->user;
        if ($owner !== null) {
            $accepted = $validated['decision'] === 'validated';
            app(NotifyUser::class)->execute(
                $owner,
                'provider',
                $accepted ? 'Profil intervenant validé' : 'Profil intervenant refusé',
                $accepted
                    ? 'Votre dossier a été validé — vous pouvez recevoir des missions.'
                    : 'Votre dossier a été refusé' . (isset($validated['motive']) ? " : {$validated['motive']}" : '.'),
                '/intervenant',
            );
        }

        // Réponse exacte du mock : { "message": "Décision enregistrée." }
        return response()->json(['message' => 'Décision enregistrée.']);
    }
}
