<?php

namespace App\Modules\Payment\Application\Actions;

use App\Modules\Identity\Infrastructure\Models\User;
use App\Modules\Payment\Domain\Enums\PaymentState;
use App\Modules\Payment\Domain\Services\PaymentStateMachine;
use App\Modules\Payment\Infrastructure\Models\Payment;
use App\Modules\Requests\Domain\Enums\MissionStatus;
use App\Modules\Requests\Infrastructure\Models\Mission;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpException;

/**
 * Initie le paiement séquestre d'une mission.
 *
 * L'en-tête `Idempotency-Key` est obligatoire : un rejeu avec la MÊME
 * clé renvoie le paiement existant (201) ; une clé DIFFÉRENTE sur une
 * mission déjà payée → 409 (contrat).
 *
 * Le paiement naît `initie` puis passe `attente_fonds` : c'est le
 * simulateur PSP qui appellé en HTTP (`POST {PSP_URL}/charge`) qui
 * déclenchera le webhook signé faisant passer en `sequestre` (succès)
 * ou `echec`. Si le PSP est injoignable, le paiement passe `echec`.
 */
class InitiatePayment
{
    /** Statuts de mission acceptant un paiement (mock frontend). */
    private const PAYABLE = [
        MissionStatus::Attribuee,
        MissionStatus::EnCours,
        MissionStatus::PreuveDeposee,
    ];

    public function execute(User $user, string $missionId, ?string $idempotencyKey): Payment
    {
        if ($idempotencyKey === null || strlen($idempotencyKey) < 8 || strlen($idempotencyKey) > 64) {
            throw ValidationException::withMessages([
                'Idempotency-Key' => ['En-tête Idempotency-Key requis (8-64 caractères).'],
            ]);
        }

        // Rejeu exact : la clé a déjà produit un paiement → on le renvoie.
        $replayed = Payment::where('idempotency_key', $idempotencyKey)->first();
        if ($replayed !== null) {
            return $replayed;
        }

        $mission = Mission::find($missionId);
        if ($mission === null) {
            throw new HttpException(404, 'Mission introuvable.');
        }

        if ($mission->client_id !== $user->id) {
            throw new HttpException(403, 'Seul le client paie.');
        }

        if (! in_array($mission->status, self::PAYABLE, true)) {
            throw new HttpException(409, "La mission n'est pas payable dans cet état.");
        }

        $payment = DB::transaction(function () use ($mission, $idempotencyKey) {
            // Verrou sur la mission : pas de double paiement concurrent.
            $locked = Mission::whereKey($mission->id)->lockForUpdate()->firstOrFail();

            $existing = Payment::where('mission_id', $locked->id)->first();
            if ($existing !== null) {
                throw new HttpException(409, 'Paiement déjà existant pour cette mission.');
            }

            $payment = Payment::create([
                'mission_id' => $locked->id,
                'amount_xof' => $locked->price_xof,
                'state' => PaymentState::Initie,
                'reference' => 'PAY-'.strtoupper(Str::random(10)),
                'idempotency_key' => $idempotencyKey,
                // Deux OTP distincts : remise (client) et réception (intervenant).
                'remise_otp' => $this->generateOtp(),
                'reception_otp' => $this->generateOtp(),
                'timeline' => [
                    ['state' => 'initie', 'at' => now()->toISOString()],
                ],
            ]);

            // initie → attente_fonds : le PSP doit maintenant être contacté.
            PaymentStateMachine::transition(PaymentState::Initie, PaymentState::AttenteFonds);
            $payment->forceFill(['state' => PaymentState::AttenteFonds])->save();
            $payment->pushTimeline('attente_fonds');

            return $payment;
        });

        $this->chargePsp($payment);

        return $payment->fresh();
    }

    /**
     * Demande un ordre de paiement au simulateur PSP. En cas d'échec
     * réseau/réponse, le paiement passe `echec` (transition autorisée
     * depuis attente_fonds) et une 502 est renvoyée au client.
     */
    private function chargePsp(Payment $payment): void
    {
        $base = rtrim((string) config('services.psp.url'), '/');
        $scenario = config('services.psp.scenario');
        $url = $base.'/charge'.($scenario ? '?scenario='.urlencode((string) $scenario) : '');

        try {
            $response = Http::timeout(5)->acceptJson()->post($url, [
                'payment_id' => $payment->id,
                'idempotency_key' => $payment->idempotency_key,
                'amount_xof' => $payment->amount_xof,
                'currency' => 'XOF',
            ]);
        } catch (\Throwable) {
            $this->markFailed($payment);
            throw new HttpException(502, 'Le prestataire de paiement est injoignable.');
        }

        if (! $response->successful()) {
            $this->markFailed($payment);
            throw new HttpException(502, 'Le prestataire de paiement a refusé la demande.');
        }
    }

    /** attente_fonds → echec (webhook de secours si le PSP répond trop tard). */
    private function markFailed(Payment $payment): void
    {
        if ($payment->state === PaymentState::AttenteFonds) {
            PaymentStateMachine::transition(PaymentState::AttenteFonds, PaymentState::Echec);
            $payment->forceFill(['state' => PaymentState::Echec])->save();
            $payment->pushTimeline('echec');
        }
    }

    /** Code OTP : démo → 000000, sinon aléatoire 6 chiffres. */
    private function generateOtp(): string
    {
        if (in_array(config('app.env'), ['local', 'demo', 'testing'], true)) {
            return '000000';
        }

        return str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
    }
}
