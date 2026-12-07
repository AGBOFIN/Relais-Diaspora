<?php

namespace App\Modules\Requests\Application\Actions;

use App\Modules\Requests\Domain\Enums\MissionStatus;
use App\Modules\Requests\Domain\Enums\MissionStepKind;
use App\Modules\Requests\Domain\Exceptions\InvalidDeliveryCodeException;
use App\Modules\Requests\Domain\Services\MissionStateMachine;
use App\Modules\Requests\Infrastructure\Models\DeliveryCode;
use App\Modules\Requests\Infrastructure\Models\Mission;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Symfony\Component\HttpKernel\Exception\HttpException;

/**
 * Code de remise à usage unique. Le client le consulte (créé à la
 * demande, valable 1 h) ; l'intervenant le saisit pour marquer la
 * mission « livrée ». 5 tentatives max, comme le mock.
 */
class DeliveryCodeService
{
    /** Code affiché au client (créé à la demande si absent). */
    public function forClient(Mission $mission): DeliveryCode
    {
        return $mission->deliveryCode()->firstOrCreate(
            ['mission_id' => $mission->id],
            [
                'code' => $this->generate(),
                'expires_at' => now()->addHour(),
            ],
        );
    }

    /**
     * Vérifie le code saisi par l'intervenant.
     *
     * @throws HttpException 422 trop de tentatives / transition impossible
     * @throws InvalidDeliveryCodeException 422 code invalide (+ attempts_left)
     */
    public function verify(Mission $mission, string $code): Mission
    {
        $delivery = $mission->deliveryCode;

        // Le compteur de tentatives est incrémenté HORS transaction :
        // même un code invalide doit consommer une tentative (sinon un
        // rollback annulerait le comptage — faille de brute-force).
        if ($delivery !== null) {
            $delivery->increment('attempts');
            $delivery->refresh();
        }

        if ($delivery !== null && $delivery->attempts > DeliveryCode::MAX_ATTEMPTS) {
            throw new HttpException(422, 'Trop de tentatives. Contactez le support.');
        }

        $attemptsLeft = $delivery === null
            ? 0
            : max(0, DeliveryCode::MAX_ATTEMPTS - $delivery->attempts);

        $valid = $delivery !== null
            && $delivery->used_at === null
            && $delivery->expires_at->isFuture()
            && hash_equals($delivery->code, strtoupper(trim($code)));

        if (! $valid || $delivery === null) {
            throw new InvalidDeliveryCodeException($attemptsLeft);
        }

        return DB::transaction(function () use ($mission, $delivery) {
            $delivery->forceFill(['used_at' => now()])->save();

            // La mission passe « livrée » si l'état est atteignable ;
            // une mission déjà clôturée/annulée renvoie 422.
            if (! MissionStateMachine::canReach($mission->status, MissionStatus::Livree)) {
                throw new HttpException(422, 'Transition de mission impossible.');
            }

            $mission->forceFill(['status' => MissionStatus::Livree])->save();
            $mission->steps()->create([
                'kind' => MissionStepKind::Delivered,
                'note' => 'Code de remise validé',
            ]);

            return $mission->fresh(['request.items', 'client', 'provider', 'steps']);
        });
    }

    /** Code alphanumérique 6 caractères. */
    private function generate(): string
    {
        return Str::upper(Str::random(6));
    }
}
