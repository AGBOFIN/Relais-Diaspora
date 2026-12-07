<?php

use App\Modules\Moderation\Domain\Detection\DecisionMaker;
use App\Modules\Moderation\Domain\Detection\DetectionPipeline;
use App\Modules\Moderation\Domain\Detection\Normalizer;
use App\Modules\Moderation\Domain\Detection\ScoreCalculator;

/*
|--------------------------------------------------------------------------
| Normalizer — nombres composés français et garde-fous
|--------------------------------------------------------------------------
|
| Chaque forme composée (0-99) est vérifiée individuellement, ainsi
| que les collisions métier : prix, quantités, heures et âges exprimés
| en lettres ne doivent produire ni suite de 8 chiffres ni détection.
|
*/

function normalizerAnalyzable(string $text): string
{
    return Normalizer::analyzable(Normalizer::normalize($text));
}

function normalizerPipeline(): DetectionPipeline
{
    $scorer = new ScoreCalculator;

    return new DetectionPipeline($scorer, new DecisionMaker($scorer));
}

test('les formes composées françaises sont converties en chiffres', function (string $text, string $expected) {
    expect(normalizerAnalyzable($text))->toContain($expected);
})->with([
    // Quatre-vingt : 80, 90, 91-99.
    'quatre-vingt' => ['quatre-vingt', '80'],
    'quatre-vingts' => ['quatre-vingts', '80'],
    'quatre-vingt-dix' => ['quatre-vingt-dix', '90'],
    'quatre-vingt-dix-neuf' => ['quatre-vingt-dix-neuf', '99'],
    'quatre-vingt-dix-deux' => ['quatre-vingt-dix-deux', '92'],
    // Soixante : 60, 61-69, 70-79, « et onze »…« et seize ».
    'soixante' => ['soixante', '60'],
    'soixante-deux' => ['soixante-deux', '62'],
    'soixante-dix' => ['soixante-dix', '70'],
    'soixante-dix-neuf' => ['soixante-dix-neuf', '79'],
    'soixante et onze' => ['soixante et onze', '71'],
    'soixante et seize' => ['soixante et seize', '76'],
    // Dix + unité : 11-19 hors formes irrégulières.
    'dix-neuf' => ['dix-neuf', '19'],
    'dix-huit' => ['dix-huit', '18'],
    'dix' => ['dix', '10'],
    // Dizaines + unité, avec ou sans trait d’union, « et ».
    'trente-quatre' => ['trente-quatre', '34'],
    'trente quatre' => ['trente quatre', '34'],
    'cinquante-six' => ['cinquante-six', '56'],
    'vingt et un' => ['vingt et un', '21'],
    'quarante et une' => ['quarante et une', '41'],
    // Variantes belges / suisses.
    'septante' => ['septante', '70'],
    'septante-deux' => ['septante-deux', '72'],
    'nonante' => ['nonante', '90'],
    'nonante-cinq' => ['nonante-cinq', '95'],
    // Mélange chiffres et mots.
    'quatre-vingt 12' => ['quatre-vingt 12', '8012'],
]);

test('une série de nombres composés forme une suite de chiffres collable', function () {
    // 93-21-54-19 → « 93215419 » : huit chiffres, détectable comme numéro.
    $analyzable = normalizerAnalyzable('nonante-trois vingt et un cinquante-quatre dix-neuf');

    expect($analyzable)->toContain('93215419');
    expect(normalizerPipeline()->inspect('nonante-trois vingt et un cinquante-quatre dix-neuf')->isClean())->toBeFalse();
});

test('les prix en lettres ne produisent pas de suite de 8 chiffres', function (string $text) {
    // « mille »/« cent » ne sont pas convertis : ils cassent la suite.
    expect(normalizerPipeline()->inspect($text)->isClean())->toBeTrue();
})->with([
    'prix rond en lettres' => ['quatre-vingt-dix mille francs'],
    'prix avec cent' => ['trois cent cinquante francs'],
    'prix long' => ['deux cent mille neuf cent francs'],
]);

test('les quantités, heures et âges en lettres restent propres', function (string $text) {
    expect(normalizerPipeline()->inspect($text)->isClean())->toBeTrue();
})->with([
    'quantité en lettres' => ['il me faut vingt-cinq kilos de manioc'],
    'quantité + unité' => ['douze sacs de ciment'],
    'heure en lettres' => ['le portail ouvre à neuf heures trente'],
    'heure de rendez-vous' => ['rendez-vous à quatorze heures'],
    'âge' => ['il a soixante-dix ans'],
    'âge jeune' => ['elle a vingt-cinq ans'],
    'durée' => ['la livraison prend une heure et demie'],
    'année' => ['en l\'an deux mille vingt-six'],
]);
