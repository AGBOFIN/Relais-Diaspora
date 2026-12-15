<?php

namespace App\Modules\Payment\Presentation\Http\Controllers;

use App\Events\PaymentUpdated;
use App\Modules\Identity\Application\Actions\NotifyUser;
use App\Modules\Payment\Application\Actions\ConfirmPayment;
use App\Modules\Payment\Application\Actions\InitiatePayment;
use App\Modules\Payment\Application\Actions\OpenDispute;
use App\Modules\Payment\Domain\Enums\PaymentState;
use App\Modules\Payment\Domain\Services\ReceiptPdf;
use App\Modules\Payment\Infrastructure\Models\Payment;
use App\Modules\Payment\Presentation\Http\Requests\ConfirmPaymentRequest;
use App\Modules\Payment\Presentation\Http\Requests\InitiatePaymentRequest;
use App\Modules\Payment\Presentation\Http\Requests\OpenDisputeRequest;
use App\Modules\Payment\Presentation\Http\Resources\PaymentResource;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request as HttpRequest;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;
use Symfony\Component\HttpKernel\Exception\HttpException;

/**
 * Endpoints /payments : initiation idempotente, consultation,
 * double confirmation OTP, litige, reçu PDF.
 */
class PaymentController
{
    /** POST /payments → Payment 201 (rejeu idempotent → même paiement) */
    public function store(InitiatePaymentRequest $request, InitiatePayment $initiate): JsonResponse
    {
        $payment = $initiate->execute(
            $request->user(),
            $request->validated('mission_id'),
            $request->header('Idempotency-Key'),
        );

        return response()->json(
            PaymentResource::make($payment)->resolve($request),
            201,
        );
    }

    /** GET /payments?mission_id=… → { data: Payment[] } 200 | 404 | 403 */
    public function show(HttpRequest $request): JsonResponse
    {
        $missionId = $request->validate([
            'mission_id' => ['required', 'uuid'],
        ])['mission_id'];

        // Contrat : tableau sous `data` (un paiement par jalon possible
        // pour les missions « construction » — actuellement 0 ou 1).
        $payments = Payment::where('mission_id', $missionId)->get();
        if ($payments->isEmpty()) {
            throw new HttpException(404, 'Aucun paiement pour cette mission.');
        }

        foreach ($payments as $payment) {
            Gate::authorize('view', $payment);
        }

        return response()->json([
            'data' => PaymentResource::collection($payments)->resolve($request),
        ]);
    }

    /** POST /payments/{payment}/confirm → Payment 200 | 422 */
    public function confirm(ConfirmPaymentRequest $request, Payment $payment, ConfirmPayment $confirm): JsonResponse
    {
        Gate::authorize('confirm', $payment);

        $updated = $confirm->execute($request->user(), $payment, $request->validated('otp'));

        PaymentUpdated::dispatch($updated->fresh());
        $this->notifyCounterparty($updated, $request->user()->id, 'payment', 'Paiement mis à jour');

        return response()->json(
            PaymentResource::make($updated)->resolve($request),
        );
    }

    /** POST /payments/{payment}/dispute → 201 litige ouvert | 409 */
    public function dispute(OpenDisputeRequest $request, Payment $payment, OpenDispute $open): JsonResponse
    {
        Gate::authorize('dispute', $payment);

        $open->execute($request->user(), $payment, $request->validated('reason'));

        PaymentUpdated::dispatch($payment->fresh());
        $this->notifyCounterparty($payment, $request->user()->id, 'payment', 'Litige ouvert');

        return response()->json(['message' => 'Litige ouvert.'], 201);
    }

    /** GET /payments/{payment}/receipt → application/pdf | 409 */
    public function receipt(Payment $payment, ReceiptPdf $pdf): Response
    {
        Gate::authorize('view', $payment);

        if ($payment->state !== PaymentState::Cloture) {
            throw new HttpException(409, 'Paiement non clôturé.');
        }

        return response($pdf->render($payment), 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'inline; filename="recu-'.$payment->reference.'.pdf"',
        ]);
    }

    /** Notifie l'autre participant de la mission (client ↔ intervenant). */
    private function notifyCounterparty(Payment $payment, string $actorId, string $type, string $title): void
    {
        $mission = $payment->mission;
        $recipient = $mission->client_id === $actorId ? $mission->provider : $mission->client;
        if ($recipient === null) {
            return;
        }
        app(NotifyUser::class)->execute(
            $recipient,
            $type,
            $title,
            "« {$mission->request?->title} » : {$payment->state->value}.",
            "/missions/{$mission->id}",
        );
    }
}
