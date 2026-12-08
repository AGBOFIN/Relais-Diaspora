<?php

namespace App\Modules\Payment\Presentation\Http\Controllers;

use App\Modules\Payment\Application\Actions\ProcessPspWebhook;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpKernel\Exception\HttpException;

/**
 * POST /api/v1/webhooks/psp — endpoint PUBLIC (pas de Sanctum) appelé
 * par le simulateur PSP. Authentification propre : signature HMAC-SHA256
 * du corps brut + horodatage dans une fenêtre de ±5 minutes.
 */
class PspWebhookController
{
    /** Fenêtre de validité de l'horodatage (ms). */
    private const TIMESTAMP_TOLERANCE_MS = 300_000;

    public function store(Request $request, ProcessPspWebhook $process): JsonResponse
    {
        $raw = $request->getContent();
        $signature = $request->header('x-psp-signature');
        $timestamp = $request->header('x-psp-timestamp');
        $secret = (string) config('services.psp.webhook_secret');

        // 1) Signature HMAC-SHA256 du corps brut, comparée en temps constant.
        $expected = hash_hmac('sha256', $raw, $secret);
        if (! is_string($signature) || ! hash_equals($expected, $signature)) {
            throw new HttpException(401, 'Signature de webhook invalide.');
        }

        // 2) Horodatage à ±5 min (anti-rejeu temporel).
        $ts = is_string($timestamp) ? (int) $timestamp : 0;
        if ($ts <= 0 || abs(now()->getTimestampMs() - $ts) > self::TIMESTAMP_TOLERANCE_MS) {
            throw new HttpException(401, 'Horodatage de webhook invalide.');
        }

        $event = json_decode($raw, true);
        if (! is_array($event)) {
            throw new HttpException(400, 'Payload de webhook illisible.');
        }

        $result = $process->execute($event, $signature);

        return response()->json(['status' => $result], 200);
    }
}
