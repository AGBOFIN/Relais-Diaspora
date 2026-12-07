<?php

namespace App\Modules\Identity\Application\Actions;

use App\Modules\Identity\Domain\Enums\ProviderProfileStatus;
use App\Modules\Identity\Infrastructure\Models\ProviderProfile;
use App\Modules\Identity\Infrastructure\Models\User;
use App\Modules\Requests\Domain\Services\ContactDetector;
use App\Shared\Support\ImageSanitizer;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Déclare (ou met à jour) le profil intervenant d'un utilisateur.
 * La « pièce » est une image fictive stockée hors du webroot (disque local).
 * Un nouveau dépôt repasse le profil en `pending` pour revalidation.
 */
class UpsertProviderProfile
{
    public function __construct(
        private readonly ContactDetector $contactDetector,
    ) {}

    /**
     * @param  array{kind: string, city?: ?string}  $data
     */
    public function execute(User $user, array $data, UploadedFile $fictiveDoc): ProviderProfile
    {
        // `city` est le seul texte libre du profil : coordonnées → 422,
        // signal faible → conservé + alerte responsable.
        if (isset($data['city']) && is_string($data['city']) && trim($data['city']) !== '') {
            $detection = $this->contactDetector->inspect($user, null, $data['city'], 'profile');

            if ($detection->blocked) {
                throw ValidationException::withMessages([
                    'city' => ['Les coordonnées ne sont pas autorisées sur la plateforme.'],
                ]);
            }
        }

        // Stockage PRIVÉ (disque local, hors webroot) : jamais d'URL publique.
        // Nom aléatoire + contenu ré-encodé pour supprimer les métadonnées EXIF.
        $extension = $this->extensionFor($fictiveDoc);
        $path = 'provider-docs/'.Str::random(48).'.'.$extension;
        Storage::disk('private')->put(
            $path,
            ImageSanitizer::stripMetadata($fictiveDoc),
        );

        return ProviderProfile::updateOrCreate(
            ['user_id' => $user->id],
            [
                'kind' => $data['kind'],
                'city' => $data['city'] ?? null,
                'fictive_doc_path' => $path,
                'status' => ProviderProfileStatus::Pending,
                'validated_by' => null,
                'validated_at' => null,
                'decision_motive' => null,
            ],
        );
    }

    /** Extension déduite du type MIME validé (jamais du nom fourni par le client). */
    private function extensionFor(UploadedFile $file): string
    {
        return match ($file->getClientMimeType()) {
            'image/jpeg' => 'jpg',
            'image/webp' => 'webp',
            default => 'png',
        };
    }
}
