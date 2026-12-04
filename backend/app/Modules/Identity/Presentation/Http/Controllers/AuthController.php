<?php

namespace App\Modules\Identity\Presentation\Http\Controllers;

use App\Modules\Identity\Application\Actions\IssueAuthChallenge;
use App\Modules\Identity\Application\Actions\RegisterUser;
use App\Modules\Identity\Application\Actions\ResendAuthChallenge;
use App\Modules\Identity\Application\Actions\VerifyAuthChallenge;
use App\Modules\Identity\Domain\Exceptions\AuthChallengeInvalidException;
use App\Modules\Identity\Domain\Exceptions\AuthChallengeNotFoundException;
use App\Modules\Identity\Domain\Exceptions\InvalidOtpCodeException;
use App\Modules\Identity\Domain\Exceptions\OtpAttemptsExceededException;
use App\Modules\Identity\Infrastructure\Models\User;
use App\Modules\Identity\Presentation\Http\Requests\LoginRequest;
use App\Modules\Identity\Presentation\Http\Requests\OtpResendRequest;
use App\Modules\Identity\Presentation\Http\Requests\OtpVerifyRequest;
use App\Modules\Identity\Presentation\Http\Requests\RegisterRequest;
use App\Modules\Identity\Presentation\Http\Resources\AuthChallengeResource;
use App\Modules\Identity\Presentation\Http\Resources\UserResource;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Symfony\Component\HttpFoundation\Response;

/**
 * Endpoints /auth/* du contrat (aucune logique métier ici : tout est
 * délégué aux Actions de la couche Application).
 *
 * Les ressources sont résolues en tableaux pour renvoyer les objets
 * « à plat » exigés par le contrat (pas de wrapper { data: ... }).
 */
class AuthController
{
    /** POST /auth/register → 201 AuthChallenge */
    public function register(
        RegisterRequest $request,
        RegisterUser $registerUser,
    ): JsonResponse {
        [, $challenge] = $registerUser->execute($request->validated());

        return response()->json(
            AuthChallengeResource::make($challenge)->resolve($request),
            Response::HTTP_CREATED,
        );
    }

    /** POST /auth/login → 200 AuthChallenge | 401 | 429 (throttle:auth-login) */
    public function login(
        LoginRequest $request,
        IssueAuthChallenge $issueChallenge,
    ): JsonResponse {
        $user = User::where('email', $request->string('email'))->first();

        // Même message pour « inconnu » et « mauvais mot de passe » : pas d'énumération.
        if ($user === null || ! Hash::check($request->string('password'), $user->password)) {
            return response()->json(['message' => 'Identifiants invalides.'], 401);
        }

        return response()->json(
            AuthChallengeResource::make($issueChallenge->execute($user))->resolve($request),
        );
    }

    /** POST /auth/otp/verify → 200 Session | 401 | 422 */
    public function verifyOtp(
        OtpVerifyRequest $request,
        VerifyAuthChallenge $verify,
    ): JsonResponse {
        try {
            [$user, $token] = $verify->execute(
                $request->string('challenge_id'),
                $request->string('code'),
            );
        } catch (InvalidOtpCodeException $e) {
            // Charge utile { message, attempts_left } exigée par le contrat.
            return response()->json($e->payload(), 401);
        } catch (AuthChallengeInvalidException|OtpAttemptsExceededException $e) {
            return response()->json(['message' => $e->getMessage()], $e->getStatusCode());
        }

        return response()->json([
            'token' => $token,
            'token_type' => 'Bearer',
            'user' => UserResource::make($user)->resolve($request),
        ]);
    }

    /** POST /auth/otp/resend → 200 AuthChallenge | 404 | 429 (throttle) */
    public function resendOtp(
        OtpResendRequest $request,
        ResendAuthChallenge $resend,
    ): JsonResponse {
        try {
            $challenge = $resend->execute($request->string('challenge_id'));
        } catch (AuthChallengeNotFoundException $e) {
            return response()->json(['message' => $e->getMessage()], 404);
        }

        return response()->json(
            AuthChallengeResource::make($challenge)->resolve($request),
        );
    }

    /** POST /auth/logout → 204 (révocation du jeton courant) */
    public function logout(Request $request): Response
    {
        $request->user()->currentAccessToken()->delete();

        return response()->noContent();
    }

    /** GET /auth/me → 200 User (sans email ni téléphone) */
    public function me(Request $request): JsonResponse
    {
        return response()->json(
            UserResource::make($request->user())->resolve($request),
        );
    }
}
