<?php

namespace App\Modules\Payment\Presentation\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

/** Décision du responsable : pay (verser) ou refund (rembourser) + motif. */
class ResolveDisputeRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true; // restreint par le middleware role:manager,admin
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'decision' => ['required', 'string', 'in:pay,refund'],
            'motive' => ['required', 'string', 'min:10', 'max:1000'],
        ];
    }
}
