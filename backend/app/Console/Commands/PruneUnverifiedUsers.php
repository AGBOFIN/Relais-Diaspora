<?php

namespace App\Console\Commands;

use App\Modules\Identity\Infrastructure\Models\User;
use Illuminate\Console\Command;

/**
 * Supprime les comptes jamais vérifiés (OTP non complété) depuis plus de
 * 24 h. Leurs défis OTP et profils éventuels partent en cascade (FK).
 *
 * Planifié chaque jour dans routes/console.php.
 */
class PruneUnverifiedUsers extends Command
{
    protected $signature = 'identity:prune-unverified-users {--hours=24 : Âge maximum des comptes non vérifiés}';

    protected $description = 'Supprime les comptes non vérifiés (email_verified_at NULL) de plus de 24 h';

    public function handle(): int
    {
        $hours = max(1, (int) $this->option('hours'));

        $deleted = User::whereNull('email_verified_at')
            ->where('created_at', '<', now()->subHours($hours))
            ->delete();

        $this->info("{$deleted} compte(s) non vérifié(s) supprimé(s) (seuil : {$hours} h).");

        return self::SUCCESS;
    }
}
