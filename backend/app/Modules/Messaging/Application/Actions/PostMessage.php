<?php

namespace App\Modules\Messaging\Application\Actions;

use App\Modules\Identity\Infrastructure\Models\User;
use App\Modules\Messaging\Infrastructure\Models\Message;
use App\Modules\Requests\Domain\Services\ContactDetection;
use App\Modules\Requests\Domain\Services\ContactDetector;
use App\Modules\Requests\Infrastructure\Models\Mission;
use Illuminate\Support\Facades\DB;

/**
 * Envoie un message dans une mission. Le texte passe TOUJOURS par le
 * ContactDetector (ScreenText : normalisation → règles → score →
 * décision → journal → récidive → alerte) :
 * - décision « masked » : le message est stocké masqué (corps =
 *   avertissement, jamais le texte d'origine) ;
 * - décision « flagged » : le message est conservé et une alerte est
 *   ouverte pour le responsable.
 *
 * Fragmentation : les derniers messages NON masqués du même expéditeur
 * dans la mission sont concaténés au nouveau texte — un numéro coupé
 * en plusieurs messages (« 90 12 » puis « 34 56 ») est détecté.
 */
class PostMessage
{
    /** Profondeur de la fenêtre glissante (messages récents). */
    private const WINDOW_SIZE = 5;

    public function __construct(
        private readonly ContactDetector $contactDetector,
    ) {}

    public function execute(User $sender, Mission $mission, string $body): Message
    {
        $text = trim($body);
        $priorContext = $this->recentContext($sender, $mission);

        $detection = $this->contactDetector->inspect(
            $sender, $mission, $text, 'chat', $priorContext,
        );

        return DB::transaction(function () use ($sender, $mission, $text, $detection) {
            $message = Message::create([
                'mission_id' => $mission->id,
                'sender_id' => $sender->id,
                'body' => $detection->blocked ? ContactDetection::MASK_WARNING : $text,
                'masked' => $detection->blocked,
            ]);

            return $message->load('sender');
        });
    }

    /**
     * Corps des WINDOW_SIZE derniers messages non masqués du même
     * expéditeur dans cette mission (du plus ancien au plus récent).
     */
    private function recentContext(User $sender, Mission $mission): string
    {
        return Message::query()
            ->where('mission_id', $mission->id)
            ->where('sender_id', $sender->id)
            ->where('masked', false)
            ->latest('created_at')
            ->limit(self::WINDOW_SIZE)
            ->pluck('body')
            ->reverse()
            ->implode(' ');
    }
}
