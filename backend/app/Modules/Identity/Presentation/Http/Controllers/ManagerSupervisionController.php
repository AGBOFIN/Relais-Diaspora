<?php

namespace App\Modules\Identity\Presentation\Http\Controllers;

use App\Modules\Identity\Domain\Enums\UserStatus;
use App\Modules\Identity\Infrastructure\Models\User;
use App\Modules\Moderation\Infrastructure\Models\Alert;
use App\Modules\Moderation\Infrastructure\Models\DetectionEvent;
use App\Modules\Payment\Domain\Enums\PaymentState;
use App\Modules\Payment\Infrastructure\Models\Dispute;
use App\Modules\Payment\Infrastructure\Models\Payment;
use App\Modules\Requests\Domain\Enums\MissionStatus;
use App\Modules\Requests\Domain\Enums\RequestStatus;
use App\Modules\Requests\Infrastructure\Models\Mission;
use App\Modules\Requests\Infrastructure\Models\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request as HttpRequest;
use Illuminate\Support\Facades\DB;

/**
 * GET /manager/supervision → vue d'ensemble pour les responsables :
 * compteurs, sept derniers jours de détections, utilisateurs à risque.
 */
class ManagerSupervisionController
{
    /** GET /manager/supervision → { stats, detections, risky_users } */
    public function index(HttpRequest $request): JsonResponse
    {
        $usersByStatus = User::query()
            ->select('status', DB::raw('count(*) as n'))
            ->groupBy('status')
            ->pluck('n', 'status');

        $stats = [
            'users_total' => (int) $usersByStatus->sum(),
            'users_active' => (int) ($usersByStatus[UserStatus::Active->value] ?? 0),
            'users_restricted' => (int) ($usersByStatus[UserStatus::Restricted->value] ?? 0),
            'requests_open' => Request::where('status', RequestStatus::Published->value)->count(),
            'missions_active' => Mission::whereNotIn('status', [
                MissionStatus::Confirmee->value,
                MissionStatus::Annulee->value,
            ])->count(),
            'payments_sequestre_xof' => (int) Payment::where('state', PaymentState::Sequestre->value)
                ->sum('amount_xof'),
            'payments_cloture_xof' => (int) Payment::where('state', PaymentState::Cloture->value)
                ->sum('amount_xof'),
            'alerts_open' => Alert::where('status', 'open')->count(),
            'disputes_open' => Dispute::where('state', 'open')->count(),
            'detections_7d' => DetectionEvent::where('created_at', '>=', now()->subDays(7))->count(),
        ];

        $detections = DetectionEvent::with('user')
            ->latest('created_at')
            ->limit(50)
            ->get()
            ->map(fn (DetectionEvent $d) => [
                'id' => $d->id,
                'user_pseudonym' => $d->user?->pseudonym,
                'mission_id' => $d->mission_id,
                'normalized' => $d->normalized,
                'rule_hits' => $d->rule_hits ?? [],
                'score' => $d->score,
                'decision' => $d->decision,
                'created_at' => $d->created_at?->toISOString(),
            ]);

        // Utilisateurs les plus détectés (30 derniers jours).
        $riskyUsers = DetectionEvent::query()
            ->select('user_id', DB::raw('count(*) as detections'), DB::raw('max(score) as last_score'))
            ->where('created_at', '>=', now()->subDays(30))
            ->groupBy('user_id')
            ->orderByDesc('detections')
            ->limit(10)
            ->get()
            ->map(function ($row) {
                $user = User::find($row->user_id);

                return [
                    'user_pseudonym' => $user?->pseudonym ?? '—',
                    'detections' => (int) $row->detections,
                    'last_score' => (int) $row->last_score,
                ];
            });

        return response()->json([
            'stats' => $stats,
            'detections' => $detections,
            'risky_users' => $riskyUsers,
        ]);
    }
}
