<?php

namespace App\Modules\Requests\Application\Actions;

use App\Modules\Identity\Infrastructure\Models\User;
use App\Modules\Requests\Domain\Enums\MissionStatus;
use App\Modules\Requests\Domain\Services\ContactDetector;
use App\Modules\Requests\Infrastructure\Models\Mission;
use App\Modules\Requests\Infrastructure\Models\Review;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpException;

/**
 * Avis client après clôture : un seul avis par mission, uniquement sur
 * une mission « confirmee ». Met à jour la moyenne de l'intervenant
 * (`users.rating_avg`, exposée via ProviderProfile.rating_avg).
 */
class SubmitReview
{
    public function __construct(
        private readonly ContactDetector $contactDetector,
    ) {}

    /**
     * @param  array{rating: int, comment?: ?string}  $data
     */
    public function execute(User $client, Mission $mission, array $data): Review
    {
        if ($mission->status !== MissionStatus::Confirmee) {
            throw new HttpException(409, 'Avis possible uniquement après clôture de la mission.');
        }

        // Le commentaire est un texte libre : coordonnées → 422,
        // signal faible → conservé + alerte responsable.
        if (isset($data['comment']) && is_string($data['comment']) && trim($data['comment']) !== '') {
            $detection = $this->contactDetector->inspect(
                $client, $mission, $data['comment'], 'review',
            );

            if ($detection->blocked) {
                throw ValidationException::withMessages([
                    'comment' => ['Les coordonnées ne sont pas autorisées sur la plateforme.'],
                ]);
            }
        }

        return DB::transaction(function () use ($client, $mission, $data) {
            $exists = Review::where('mission_id', $mission->id)
                ->where('author_id', $client->id)
                ->exists();

            if ($exists) {
                throw new HttpException(409, 'Vous avez déjà laissé un avis.');
            }

            $review = Review::create([
                'mission_id' => $mission->id,
                'author_id' => $client->id,
                'rating' => $data['rating'],
                'comment' => $data['comment'] ?? null,
            ]);

            $this->refreshProviderRating($mission);

            return $review;
        });
    }

    /** Recalcule la moyenne des avis sur les missions de l'intervenant. */
    private function refreshProviderRating(Mission $mission): void
    {
        $avg = Review::query()
            ->join('missions', 'reviews.mission_id', '=', 'missions.id')
            ->where('missions.provider_id', $mission->provider_id)
            ->avg('reviews.rating');

        $mission->provider->forceFill([
            'rating_avg' => $avg === null ? null : round((float) $avg, 2),
        ])->save();
    }
}
