<?php

namespace App\Shared\Support;

use Illuminate\Http\UploadedFile;

/**
 * Hygiène des images téléversées (pièces fictives, photos de preuves…).
 *
 * - La re-encodage via GD supprime les métadonnées (EXIF, GPS, commentaires)
 *   que pourrait contenir le fichier d'origine.
 * - Si GD est absent, on renvoie le contenu tel quel : l'appelant décide
 *   (journaliser, refuser…) — ne jamais faire confiance au client.
 */
final class ImageSanitizer
{
    /**
     * Renvoie le contenu binaire nettoyé de l'image (même format).
     */
    public static function stripMetadata(UploadedFile $file): string
    {
        $content = (string) file_get_contents($file->getRealPath());

        // Sans extension GD, impossible de ré-encoder : on conserve l'original.
        if (! function_exists('imagecreatefromstring')) {
            return $content;
        }

        $image = @imagecreatefromstring($content);
        if ($image === false) {
            return $content;
        }

        ob_start();
        match ($file->getClientMimeType()) {
            'image/jpeg' => imagejpeg($image, null, 90),
            'image/webp' => imagewebp($image),
            default => self::savePng($image),
        };
        $clean = (string) ob_get_clean();
        imagedestroy($image);

        return $clean !== '' ? $clean : $content;
    }

    /** PNG avec canal alpha préservé (screenshots, images avec transparence). */
    private static function savePng(\GdImage $image): void
    {
        imagealphablending($image, false);
        imagesavealpha($image, true);
        imagepng($image);
    }
}
