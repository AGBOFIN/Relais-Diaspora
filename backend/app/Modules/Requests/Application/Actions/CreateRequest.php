<?php

namespace App\Modules\Requests\Application\Actions;

use App\Modules\Identity\Infrastructure\Models\User;
use App\Modules\Requests\Domain\Enums\RequestStatus;
use App\Modules\Requests\Domain\Enums\RequestType;
use App\Modules\Requests\Domain\Services\ContactDetector;
use App\Modules\Requests\Infrastructure\Models\Request;
use Illuminate\Support\Facades\DB;

/**
 * Publie une demande client. Un seul moteur pour les 4 types : seuls
 * `details` (champs propres au type) et `request_items` (courses)
 * varient — la validation fine est faite en amont par les FormRequests.
 *
 * Chaque texte libre passe par le ContactDetector (point d'extension
 * Moderation, actuellement no-op).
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
        // Point d'extension contacts : on inspecte les textes libres.
        // Le résultat (avertissement) n'est pas encore exploité — le lot
        // Moderation branchera masquage/signalement ici.
        foreach ([$data['title'], $data['description'] ?? null, $data['location'] ?? null] as $text) {
            if (is_string($text) && $text !== '') {
                $this->contactDetector->inspect($text);
            }
        }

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
}
