<?php

namespace App\Modules\Payment\Presentation\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

/** Confirmation OTP : 6 chiffres (versement client / réception intervenant). */
class ConfirmPaymentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true; // droits gérés par PaymentPolicy::confirm
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'otp' => ['required', 'string', 'regex:/^[0-9]{6}$/'],
        ];
    }
}
