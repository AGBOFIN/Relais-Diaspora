<?php

namespace App\Modules\Requests\Presentation\Http\Requests;

use App\Modules\Requests\Domain\Enums\RequestType;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * Publication d'une demande (POST /requests).
 *
 * Un seul moteur pour les 4 types : les champs communs sont validés ici,
 * et `details` est contrôlé par des règles PROPRES À CHAQUE TYPE
 * (course → items/receipt, service → category/appointment, etc.).
 */
class StoreRequestRequest extends FormRequest
{
    public function authorize(): bool
    {
        // Le rôle « client » est vérifié par la policy RequestPolicy@create.
        return true;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'type' => ['required', 'string', Rule::enum(RequestType::class)],
            'title' => ['required', 'string', 'min:3', 'max:150'],
            'description' => ['nullable', 'string', 'max:5000'],
            'budget_cap_xof' => ['nullable', 'integer', 'min:0'],
            'location' => ['nullable', 'string', 'max:190'],
            'deadline_at' => ['nullable', 'date'],
            'details' => ['nullable', 'array'],
            'details.*' => ['nullable'],
        ] + $this->detailsRules();
    }

    /**
     * Règles des champs propres au type (sous-clés de `details`).
     * Chaque type a son jeu : items pour les courses, jalons pour le
     * BTP, période pour les maisons, rendez-vous pour les services.
     *
     * @return array<string, mixed>
     */
    private function detailsRules(): array
    {
        return match ($this->input('type')) {
            RequestType::Course->value => [
                'details.items' => ['nullable', 'array'],
                'details.items.*.label' => ['required', 'string', 'max:190'],
                'details.items.*.quantity' => ['required', 'integer', 'min:1'],
                'details.receipt_required' => ['nullable', 'boolean'],
            ],
            RequestType::Service->value => [
                'details.category' => ['nullable', 'string', 'max:80'],
                'details.appointment_at' => ['nullable', 'date'],
                'details.report_expected' => ['nullable', 'boolean'],
            ],
            RequestType::Maison->value => [
                'details.period_start' => ['nullable', 'date'],
                'details.period_end' => ['nullable', 'date', 'after_or_equal:details.period_start'],
                'details.tasks' => ['nullable', 'array'],
                'details.tasks.*' => ['string', 'max:190'],
                'details.report_with_photos' => ['nullable', 'boolean'],
            ],
            RequestType::Construction->value => [
                'details.milestones' => ['nullable', 'array'],
                'details.milestones.*.label' => ['required', 'string', 'max:190'],
                'details.milestones.*.amount_xof' => ['required', 'integer', 'min:0'],
                'details.photos_dated' => ['nullable', 'boolean'],
            ],
            default => [],
        };
    }

    /**
     * Aplati `details.items` vers `items` pour l'action (request_items).
     *
     * @return array<string, mixed>
     */
    public function validatedDetails(): array
    {
        $validated = $this->validated();
        $data = [
            'type' => $validated['type'],
            'title' => $validated['title'],
            'description' => $validated['description'] ?? null,
            'budget_cap_xof' => $validated['budget_cap_xof'] ?? null,
            'location' => $validated['location'] ?? null,
            'deadline_at' => $validated['deadline_at'] ?? null,
            'details' => $validated['details'] ?? [],
        ];

        if (($validated['type'] ?? null) === RequestType::Course->value) {
            $data['items'] = $validated['details']['items'] ?? [];
            // `items` reste aussi dans details pour coller au contrat.
            $data['details'] = $validated['details'] ?? [];
        }

        return $data;
    }
}
