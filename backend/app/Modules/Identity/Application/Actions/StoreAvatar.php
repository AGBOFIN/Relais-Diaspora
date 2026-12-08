<?php

namespace App\Modules\Identity\Application\Actions;

use App\Modules\Identity\Infrastructure\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * POST /auth/me/avatar — photo de profil.
 *
 * Le fichier est TOUJOURS ré-encodé en JPEG 512×512 (recadrage carré
 * centré) via GD : EXIF/GPS/comments du fichier d'origine disparaissent
 * par construction. Stockage sur le disque `private` (aucune URL publique
 * possible) sous un nom aléatoire ; l'ancien fichier est supprimé.
 */
class StoreAvatar
{
    /** Côté du carré de sortie, en pixels. */
    private const SIZE = 512;

    /** Qualité JPEG de ré-encodage. */
    private const QUALITY = 85;

    public function execute(User $user, UploadedFile $file): User
    {
        $path = 'avatars/'.Str::uuid().'.jpg';

        Storage::disk('private')->put($path, $this->renderSquareJpeg($file));

        $previous = $user->avatar_url;
        $user->forceFill(['avatar_url' => $path])->save();

        // L'ancien fichier ne sert plus : on le supprime (jamais d'orphelin).
        if (is_string($previous) && $previous !== '' && $previous !== $path) {
            Storage::disk('private')->delete($previous);
        }

        return $user;
    }

    /**
     * Décode → recadre le plus grand carré centré → réduit à 512×512 →
     * ré-encode en JPEG. Le ré-encodage GD est aussi ce qui supprime
     * toutes les métadonnées (EXIF, GPS, commentaires).
     */
    private function renderSquareJpeg(UploadedFile $file): string
    {
        $realPath = $file->getRealPath();

        $source = $realPath !== false
            ? @imagecreatefromstring((string) file_get_contents($realPath))
            : false;

        if ($source === false) {
            throw ValidationException::withMessages([
                'avatar' => ['Le fichier image est illisible.'],
            ]);
        }

        $width = imagesx($source);
        $height = imagesy($source);
        $side = min($width, $height);

        // Recadrage carré centré (coordonnées entières).
        $square = imagecrop($source, [
            'x' => intdiv($width - $side, 2),
            'y' => intdiv($height - $side, 2),
            'width' => $side,
            'height' => $side,
        ]);
        imagedestroy($source);

        if ($square === false) {
            throw ValidationException::withMessages([
                'avatar' => ['Le recadrage de l\'image a échoué.'],
            ]);
        }

        $resized = imagescale($square, self::SIZE, self::SIZE);
        imagedestroy($square);

        if ($resized === false) {
            throw ValidationException::withMessages([
                'avatar' => ['Le redimensionnement de l\'image a échoué.'],
            ]);
        }

        ob_start();
        imagejpeg($resized, null, self::QUALITY);
        $jpeg = (string) ob_get_clean();
        imagedestroy($resized);

        if ($jpeg === '') {
            throw ValidationException::withMessages([
                'avatar' => ['Le ré-encodage de l\'image a échoué.'],
            ]);
        }

        return $jpeg;
    }
}
