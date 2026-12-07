<?php

namespace App\Modules\Payment\Presentation\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

/** Initiation d'un paiement : mission concernée. */
class InitiatePaymentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true; // droits gérés par InitiatePayment (client de la mission)
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'mission_id' => ['required', 'uuid'],
        ];
    }
}
