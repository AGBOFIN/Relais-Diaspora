<?php

namespace App\Modules\Requests\Presentation\Http\Controllers;

use App\Modules\Requests\Application\Actions\SubmitReview;
use App\Modules\Requests\Infrastructure\Models\Mission;
use App\Modules\Requests\Presentation\Http\Requests\SubmitReviewRequest;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Gate;

/**
 * Avis client après clôture de la mission.
 */
class ReviewController
{
    /** POST /missions/{mission}/review → 201 avis enregistré */
    public function store(SubmitReviewRequest $request, Mission $mission, SubmitReview $submit): JsonResponse
    {
        Gate::authorize('review', $mission);

        $review = $submit->execute($request->user(), $mission, $request->validated());

        // Le schéma Review n'existe pas dans le contrat : on renvoie les
        // champs utiles sans l'identité interne de l'auteur.
        return response()->json([
            'id' => $review->id,
            'mission_id' => $review->mission_id,
            'rating' => $review->rating,
            'comment' => $review->comment,
            'created_at' => $review->created_at?->toISOString(),
        ], 201);
    }
}
