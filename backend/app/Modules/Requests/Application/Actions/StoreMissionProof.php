<?php

namespace App\Modules\Requests\Application\Actions;

use App\Modules\Requests\Infrastructure\Models\Mission;
use App\Modules\Requests\Infrastructure\Models\Proof;
use App\Shared\Support\ImageSanitizer;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/**
 * Stocke une photo de preuve sur le disque PRIVÉ : nom aléatoire,
 * métadonnées EXIF/GPS supprimées par ré-encodage GD, date EXIF
 * d'origine lue AVANT nettoyage (champ `taken_at` du contrat).
 * Aucune URL publique n'est jamais générée.
 */
class StoreMissionProof
{
    public function execute(Mission $mission, UploadedFile $file, ?string $note = null): Proof
    {
        // Date EXIF d'origine, lue avant que le sanitize ne l'efface.
        $takenAt = $this->exifDate($file);

        $extension = match ($file->getClientMimeType()) {
            'image/jpeg' => 'jpg',
            'image/webp' => 'webp',
            default => 'png',
        };

        $path = 'proofs/'.$mission->id.'/'.Str::random(48).'.'.$extension;

        Storage::disk('private')->put(
            $path,
            ImageSanitizer::stripMetadata($file),
        );

        return Proof::create([
            'mission_id' => $mission->id,
            'path' => $path,
            'mime' => $file->getClientMimeType(),
            'size' => $file->getSize(),
            'taken_at' => $takenAt,
            'note' => $note,
        ]);
    }

    /** Lit DateTimeOriginal/DateTime de l'EXIF (JPEG surtout). */
    private function exifDate(UploadedFile $file): ?\DateTimeInterface
    {
        if (! function_exists('exif_read_data')
            || $file->getClientMimeType() !== 'image/jpeg') {
            return null;
        }

        $exif = @exif_read_data($file->getRealPath());
        $raw = $exif['DateTimeOriginal'] ?? $exif['DateTime'] ?? null;

        if (! is_string($raw) || $raw === '') {
            return null;
        }

        $date = \DateTimeImmutable::createFromFormat('Y:m:d H:i:s', $raw);

        return $date ?: null;
    }
}
