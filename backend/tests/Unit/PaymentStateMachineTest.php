<?php

use App\Modules\Payment\Domain\Enums\PaymentState;
use App\Modules\Payment\Domain\Exceptions\InvalidPaymentTransitionException;
use App\Modules\Payment\Domain\Services\PaymentStateMachine;

/*
|--------------------------------------------------------------------------
| Machine à états des paiements : transitions du cahier des charges
| (02-modélisation) — toute autre transition est refusée.
|--------------------------------------------------------------------------
*/

test('les transitions prévues par le cahier des charges sont acceptées', function (PaymentState $from, PaymentState $to) {
    expect(PaymentStateMachine::canTransition($from, $to))->toBeTrue();
})->with([
    'initie → attente_fonds' => [PaymentState::Initie, PaymentState::AttenteFonds],
    'attente_fonds → sequestre (webhook succès)' => [PaymentState::AttenteFonds, PaymentState::Sequestre],
    'attente_fonds → echec (webhook échec)' => [PaymentState::AttenteFonds, PaymentState::Echec],
    'sequestre → verse (OTP client)' => [PaymentState::Sequestre, PaymentState::Verse],
    'sequestre → litige (contestation)' => [PaymentState::Sequestre, PaymentState::Litige],
    'verse → attente_confirmation' => [PaymentState::Verse, PaymentState::AttenteConfirmation],
    'attente_confirmation → cloture (OTP intervenant)' => [PaymentState::AttenteConfirmation, PaymentState::Cloture],
    'attente_confirmation → litige (non reçu 72 h)' => [PaymentState::AttenteConfirmation, PaymentState::Litige],
    'litige → cloture (décision pay)' => [PaymentState::Litige, PaymentState::Cloture],
    'litige → rembourse (décision refund)' => [PaymentState::Litige, PaymentState::Rembourse],
]);

test('les transitions non prévues sont refusées', function (PaymentState $from, PaymentState $to) {
    expect(PaymentStateMachine::canTransition($from, $to))->toBeFalse()
        ->and(fn () => PaymentStateMachine::transition($from, $to))
        ->toThrow(InvalidPaymentTransitionException::class);
})->with([
    'initie → sequestre (saut interdit)' => [PaymentState::Initie, PaymentState::Sequestre],
    'initie → cloture' => [PaymentState::Initie, PaymentState::Cloture],
    'sequestre → cloture (double confirmation sautée)' => [PaymentState::Sequestre, PaymentState::Cloture],
    'sequestre → attente_confirmation (état verse sauté)' => [PaymentState::Sequestre, PaymentState::AttenteConfirmation],
    'verse → cloture' => [PaymentState::Verse, PaymentState::Cloture],
    'attente_fonds → cloture' => [PaymentState::AttenteFonds, PaymentState::Cloture],
    'attente_fonds → verse' => [PaymentState::AttenteFonds, PaymentState::Verse],
    'litige → sequestre (retour arrière)' => [PaymentState::Litige, PaymentState::Sequestre],
    'cloture → litige (terminal)' => [PaymentState::Cloture, PaymentState::Litige],
    'echec → sequestre (terminal)' => [PaymentState::Echec, PaymentState::Sequestre],
    'rembourse → cloture (terminal)' => [PaymentState::Rembourse, PaymentState::Cloture],
    'cloture → verse (terminal)' => [PaymentState::Cloture, PaymentState::Verse],
]);
