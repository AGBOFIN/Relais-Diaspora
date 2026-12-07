<?php

namespace App\Modules\Requests\Application\Actions;

use App\Modules\Identity\Infrastructure\Models\User;
use App\Modules\Requests\Domain\Enums\RequestStatus;
use App\Modules\Requests\Domain\Enums\RequestType;
use App\Modules\Requests\Domain\Services\ContactDetector;
use App\Modules\Requests\Infrastructure\Models\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Publie une demande client. Un seul moteur pour les 4 types : seuls
 * `details` (champs propres au type) et `request_items` (courses)
 * varient — la validation fine est faite en amont par les FormRequests.
 *
 * Chaque texte libre passe par le ContactDetector (ScreenText) :
 * coordonnées détectées → 422 (impossible de « masquer » un titre ou
 * une description sans tout perdre) ; signal faible → conservé +
 * alerte responsable.
 */
class CreateRequest
{
    public function __construct(
        private readonly ContactDetector $contactDetector,
    ) {}

    /**
     * @param  array{type: string, title: string, description?: ?string,
     *   budget_cap_xof?: ?int, location?: ?string, deadline_at?: ?string,
     *   details?: array<string, mixed>, items?: list<array{label: string, quantity: int}>}  $data
     */
    public function execute(User $client, array $data): Request
    {
        $this->screen($client, $data);

        return DB::transaction(function () use ($client, $data) {
            // `items` ne fait pas partie de `details` : il vit dans sa table.
            $details = $data['details'] ?? [];
            $items = $data['items'] ?? [];

            $request = Request::create([
                'client_id' => $client->id,
                'type' => RequestType::from($data['type']),
                'title' => $data['title'],
                'description' => $data['description'] ?? null,
                'budget_cap_xof' => $data['budget_cap_xof'] ?? null,
                'location' => $data['location'] ?? null,
                'deadline_at' => $data['deadline_at'] ?? null,
                'status' => RequestStatus::Published,
                'details' => $details === [] ? null : $details,
            ]);

            foreach ($items as $item) {
                $request->items()->create([
                    'label' => $item['label'],
                    'quantity' => $item['quantity'],
                ]);
            }

            return $request->load('items');
        });
    }

    /**
     * Inspecte tous les textes libres saisis (titre, description,
     * lieu, libellés d'articles, valeurs textuelles de `details`).
     *
     * @param  array<string, mixed>  $data
     */
    private function screen(User $client, array $data): void
    {
        $texts = [
            $data['title'] ?? null,
            $data['description'] ?? null,
            $data['location'] ?? null,
        ];

        foreach ($data['items'] ?? [] as $item) {
            $texts[] = $item['label'] ?? null;
        }

        // Les valeurs textuelles de `details` (jalons, tâches…).
        array_push($texts, ...$this->stringLeaves($data['details'] ?? []));

        foreach ($texts as $text) {
            if (! is_string($text) || trim($text) === '') {
                continue;
            }
            $detection = $this->contactDetector->inspect($client, null, $text, 'request');

            if ($detection->blocked) {
                throw ValidationException::withMessages([
                    'details' => ['Les coordonnées ne sont pas autorisées sur la plateforme.'],
                ]);
            }
        }
    }

    /**
     * Feuilles string d'un tableau imbriqué (details.milestones[].label…).
     *
     * @param  array<string, mixed>  $node
     * @return list<string>
     */
    private function stringLeaves(array $node): array
    {
        $leaves = [];
        foreach ($node as $value) {
            if (is_string($value)) {
                $leaves[] = $value;
            } elseif (is_array($value)) {
                array_push($leaves, ...$this->stringLeaves($value));
            }
        }

        return $leaves;
    }
}
