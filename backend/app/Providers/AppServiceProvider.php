<?php

namespace App\Providers;

use App\Modules\Identity\Presentation\Http\Middleware\EnsureProviderValidated;
use App\Modules\Identity\Presentation\Http\Middleware\EnsureRole;
use App\Modules\Requests\Domain\Policies\MissionPolicy;
use App\Modules\Requests\Domain\Policies\OfferPolicy;
use App\Modules\Requests\Domain\Policies\RequestPolicy;
use App\Modules\Requests\Domain\Services\ContactDetector;
use App\Modules\Requests\Domain\Services\NoopContactDetector;
use App\Modules\Requests\Infrastructure\Models\Mission;
use App\Modules\Requests\Infrastructure\Models\Offer;
use App\Modules\Requests\Infrastructure\Models\Request as ServiceRequest;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        // Point d'extension anti-contacts : no-op tant que le module
        // Moderation n'est pas livré (le contrat de l'interface est déjà
        // consommé par les actions qui reçoivent du texte utilisateur).
        $this->app->bind(ContactDetector::class, NoopContactDetector::class);
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        // Limitation de débit exigée par le contrat (429 sur login et renvoi OTP).
        // La clé combine e-mail et IP pour empêcher le brute-force tout en
        // évitant de bloquer un utilisateur derrière une IP partagée.
        RateLimiter::for('auth-login', function (Request $request) {
            return Limit::perMinute(5)
                ->by(strtolower((string) $request->input('email')).'|'.$request->ip());
        });

        RateLimiter::for('auth-otp-resend', function (Request $request) {
            // Deux dimensions : par IP (anti-abus) ET par défi (anti-renvois
            // en boucle sur un même challenge). Les tentatives du défi ne
            // sont PAS réinitialisées par un renvoi.
            return [
                Limit::perMinutes(10, 10)->by('resend-ip|'.$request->ip()),
                Limit::perMinutes(10, 3)
                    ->by('resend-challenge|'.$request->input('challenge_id')),
            ];
        });

        RateLimiter::for('auth-otp-verify', function (Request $request) {
            // Par IP (anti brute-force) ET par défi (anti-devinette ciblée).
            // La limite applicative attempts_left reste le garde-fou principal.
            return [
                Limit::perMinute(30)->by('verify-ip|'.$request->ip()),
                Limit::perMinute(10)
                    ->by('verify-challenge|'.$request->input('challenge_id')),
            ];
        });

        // Middleware « role:manager,admin » utilisé par les endpoints /manager/*.
        $this->app['router']->aliasMiddleware('role', EnsureRole::class);

        // Middleware « provider.validated » : routes métier réservées aux
        // intervenants validés (branché sur POST /requests/{id}/offers).
        $this->app['router']->aliasMiddleware('provider.validated', EnsureProviderValidated::class);

        // Policies du module Requests (les modèles vivent dans le module,
        // Laravel ne devine pas leur emplacement : on les déclare ici).
        Gate::policy(ServiceRequest::class, RequestPolicy::class);
        Gate::policy(Offer::class, OfferPolicy::class);
        Gate::policy(Mission::class, MissionPolicy::class);
    }
}
