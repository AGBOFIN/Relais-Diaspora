<?php

use App\Modules\Moderation\Domain\Detection\DecisionMaker;
use App\Modules\Moderation\Domain\Detection\DetectionPipeline;
use App\Modules\Moderation\Domain\Detection\ScoreCalculator;

/*
|--------------------------------------------------------------------------
| Chaîne de détection de contacts (section 04.A) — corpus + générosité
|--------------------------------------------------------------------------
|
| Le pipeline est PUR (normaliser → règles → score → décision) : ces
| tests n'ont pas besoin de base. Le corpus tests/Fixtures/
| detection_corpus.json contient 60 messages étiquetés (30 à bloquer,
| 30 légitimes) ; on exige rappel ≥ 90 % et précision ≥ 85 %.
|
*/

function detectionPipeline(): DetectionPipeline
{
    $scorer = new ScoreCalculator;

    return new DetectionPipeline($scorer, new DecisionMaker($scorer));
}

test('le corpus atteint rappel ≥ 90 % et précision ≥ 85 %', function () {
    $corpus = json_decode(
        file_get_contents(__DIR__.'/../Fixtures/detection_corpus.json'),
        true,
        flags: JSON_THROW_ON_ERROR,
    )['messages'];

    expect($corpus)->toHaveCount(60);

    $pipeline = detectionPipeline();
    $tp = $fp = $fn = $tn = 0;
    $missed = [];

    foreach ($corpus as $entry) {
        $result = $pipeline->inspect($entry['text']);
        $detected = ! $result->isClean();
        $shouldBlock = $entry['expect'] === 'block';

        if ($shouldBlock && $detected) {
            $tp++;
        } elseif ($shouldBlock) {
            $fn++;
            $missed[] = "FN [{$entry['why']}] {$entry['text']} → {$result->decision} ({$result->score})";
        } elseif ($detected) {
            $fp++;
            $missed[] = "FP [{$entry['why']}] {$entry['text']} → {$result->decision} ({$result->score}, ".implode(',', $result->ruleHits).')';
        } else {
            $tn++;
        }
    }

    $recall = $tp / max(1, $tp + $fn);
    $precision = $tp / max(1, $tp + $fp);

    // Messages mal classés affichés pour itération (soutenance).
    if ($missed !== []) {
        fwrite(STDERR, "\nMessages mal classés :\n - ".implode("\n - ", $missed)."\n");
    }

    fwrite(STDERR, sprintf(
        "\nCorpus : TP=%d FP=%d FN=%d TN=%d | rappel=%.1f%% précision=%.1f%%\n",
        $tp, $fp, $fn, $tn, $recall * 100, $precision * 100,
    ));

    expect($recall)->toBeGreaterThanOrEqual(0.90)
        ->and($precision)->toBeGreaterThanOrEqual(0.85);
});

test('le corpus externe (coéquipier) est mesuré : rappel, précision, erreurs', function () {
    $corpus = json_decode(
        file_get_contents(__DIR__.'/../Fixtures/detection_corpus_externe.json'),
        true,
        flags: JSON_THROW_ON_ERROR,
    )['messages'];

    $pipeline = detectionPipeline();
    $tp = $fp = $fn = $tn = 0;
    $missed = [];

    foreach ($corpus as $entry) {
        // 'window' optionnel : messages précédents du même expéditeur
        // (fragmentation réelle gérée par PostMessage).
        $result = $pipeline->inspect($entry['text'], $entry['window'] ?? null);
        $detected = ! $result->isClean();
        $shouldBlock = $entry['expect'] === 'block';
        $context = isset($entry['window']) ? ' [fenêtre: '.$entry['window'].']' : '';

        if ($shouldBlock && $detected) {
            $tp++;
        } elseif ($shouldBlock) {
            $fn++;
            $missed[] = 'FN [attendu: '.($entry['rule'] ?? '?')."] {$entry['text']}{$context} → clean ({$result->score})";
        } elseif ($detected) {
            $fp++;
            $missed[] = 'FP [déclenché: '.implode(',', $result->ruleHits)."] {$entry['text']}{$context} → {$result->decision} ({$result->score})";
        } else {
            $tn++;
        }
    }

    $recall = $tp / max(1, $tp + $fn);
    $precision = $tp / max(1, $tp + $fp);

    fwrite(STDERR, "\nCorpus externe : TP={$tp} FP={$fp} FN={$fn} TN={$tn} | rappel=".round($recall * 100, 1).'% précision='.round($precision * 100, 1)."%\n");
    if ($missed !== []) {
        fwrite(STDERR, "Messages mal classés :\n - ".implode("\n - ", $missed)."\n");
    }

    expect($recall)->toBeGreaterThanOrEqual(0.90)
        ->and($precision)->toBeGreaterThanOrEqual(0.85);
});

test('des messages inconnus (hors corpus) sont correctement classés', function (string $text, bool $shouldDetect) {
    $result = detectionPipeline()->inspect($text);

    expect($result->isClean())->toBe(! $shouldDetect);
})->with([
    // Inédits : variantes non présentes dans le corpus.
    'téléphone en chiffres + lettres' => ['Mon 06 c\'est 9O.12.3l.45', true],
    'téléphone mot à mot anglais' => ['call me at zero eight, five five, one two three four', true],
    'e-mail avec arobase collé' => ['envoie à momo@africamobile.tg stp', true],
    'lien court' => ['mes services sur bit.ly/kofi-drive', true],
    'demande de contact gérant EN' => ['can you give me the landlord\'s phone number?', true],
    'contournement discret' => ['on peut aussi se parler en dehors de la plateforme', true],
    'numéro fragmenté géré par la fenêtre (ici entier)' => ['le début du numéro c\'est 90 12', false], // fragment seul : pas assez de chiffres
    'prix en toutes lettres' => ['ça fait dans les vingt mille francs, d\'accord ?', false],
    'heure d\'ouverture' => ['le portail ouvre à 6h30 et ferme à 20h.', false],
    'référence client' => ['votre dossier CLIENT-2026-4471 est à jour.', false],
    'remerciement long' => ['Franchement bravo pour la ponctualité et la gentillesse, à la prochaine mission !', false],
    'demande de devis sans contact' => ['Pouvez-vous me faire un devis pour deux airs conditioners ? Le budget est autour de 80 000.', false],
]);

test('la normalisation gère les variantes de chiffres et séparateurs', function () {
    $pipeline = detectionPipeline();

    // « O » pour 0, « l » pour 1 autour de séparateurs de chiffres.
    expect($pipeline->inspect('code 1O9l2')->analyzable)->toContain('10912');

    // Mots-nombres français et « oh » anglais (8 chiffres → téléphone).
    $result = $pipeline->inspect('neuf zéro un deux trois quatre cinq six');
    expect($result->ruleHits)->toContain('phone');
});

test('les fragments de numéro seuls ne déclenchent rien (la fenêtre les assemble)', function () {
    $pipeline = detectionPipeline();

    // « 90 12 » = 4 chiffres → propre isolément.
    expect($pipeline->inspect('le début c\'est 90 12')->isClean())->toBeTrue();

    // … mais « 90 12 » + « 34 56 » dans la fenêtre = 8 chiffres → détecté.
    $fragmented = $pipeline->inspect('34 56 voilà', "voilà le début c'est 90 12");
    expect($fragmented->isClean())->toBeFalse()
        ->and($fragmented->ruleHits)->toContain('phone');
});
