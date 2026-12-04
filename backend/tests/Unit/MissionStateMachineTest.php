<?php

use App\Modules\Requests\Domain\Enums\MissionStatus;
use App\Modules\Requests\Domain\Exceptions\InvalidMissionTransitionException;
use App\Modules\Requests\Domain\Services\MissionStateMachine;

/*
|--------------------------------------------------------------------------
| Machine à états des missions (Domain)
|--------------------------------------------------------------------------
*/

test('les transitions prévues sont acceptées', function (MissionStatus $from, MissionStatus $to) {
    expect(MissionStateMachine::canTransition($from, $to))->toBeTrue();
})->with([
    'attribuée → en cours' => [MissionStatus::Attribuee, MissionStatus::EnCours],
    'attribuée → annulée' => [MissionStatus::Attribuee, MissionStatus::Annulee],
    'en cours → preuve déposée' => [MissionStatus::EnCours, MissionStatus::PreuveDeposee],
    'en cours → annulée' => [MissionStatus::EnCours, MissionStatus::Annulee],
    'preuve → en route' => [MissionStatus::PreuveDeposee, MissionStatus::EnRoute],
    'en route → livrée' => [MissionStatus::EnRoute, MissionStatus::Livree],
    'livrée → confirmée' => [MissionStatus::Livree, MissionStatus::Confirmee],
    'livrée → litige' => [MissionStatus::Livree, MissionStatus::Litige],
]);

test('les transitions non prévues sont refusées', function (MissionStatus $from, MissionStatus $to) {
    expect(MissionStateMachine::canTransition($from, $to))->toBeFalse();
    expect(fn () => MissionStateMachine::transition($from, $to))
        ->toThrow(InvalidMissionTransitionException::class);
})->with([
    'attribuée → livrée (saut d\'étapes)' => [MissionStatus::Attribuee, MissionStatus::Livree],
    'en cours → confirmée' => [MissionStatus::EnCours, MissionStatus::Confirmee],
    'confirmée → en cours (terminal)' => [MissionStatus::Confirmee, MissionStatus::EnCours],
    'annulée → en cours (terminal)' => [MissionStatus::Annulee, MissionStatus::EnCours],
    'livrée → en cours (retour interdit)' => [MissionStatus::Livree, MissionStatus::EnCours],
]);
