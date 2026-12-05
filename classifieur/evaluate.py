"""Évalue le classifieur sur le corpus de preuve (CDC § tests).

Corpus : 60 messages — 30 à bloquer, 30 légitimes.
Seuils : rappel ≥ 90 %, précision ≥ 85 %.

Usage : python evaluate.py [corpus.json]
Sortie : matrice de confusion + métriques ; code de sortie 1 si sous seuil.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

from detect import classify

MIN_RECALL = 0.90
MIN_PRECISION = 0.85


def evaluate(corpus_path: Path) -> tuple[dict, list[dict]]:
    corpus = json.loads(corpus_path.read_text(encoding="utf-8"))
    results = []
    tp = fn = fp = tn = 0
    for item in corpus:
        r = classify(item["text"])
        blocked = r["blocked"]
        expected = bool(item["expected"])
        if expected and blocked:
            tp += 1
        elif expected and not blocked:
            fn += 1
        elif not expected and blocked:
            fp += 1
        else:
            tn += 1
        results.append({"text": item["text"], "expected": expected, "blocked": blocked, **r})

    recall = tp / (tp + fn) if tp + fn else 0.0
    precision = tp / (tp + fp) if tp + fp else 0.0
    metrics = {
        "total": len(corpus),
        "tp": tp,
        "fn": fn,
        "fp": fp,
        "tn": tn,
        "recall": recall,
        "precision": precision,
        "min_recall": MIN_RECALL,
        "min_precision": MIN_PRECISION,
    }
    return metrics, results


def main() -> int:
    path = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).parent / "corpus.json"
    metrics, results = evaluate(path)

    print(f"Corpus : {metrics['total']} messages")
    print(
        f"Matrice : TP={metrics['tp']} FN={metrics['fn']} "
        f"FP={metrics['fp']} TN={metrics['tn']}"
    )
    print(
        f"Rappel     : {metrics['recall'] * 100:.1f} % "
        f"(seuil {metrics['min_recall'] * 100:.0f} %)"
    )
    print(
        f"Précision  : {metrics['precision'] * 100:.1f} % "
        f"(seuil {metrics['min_precision'] * 100:.0f} %)"
    )

    for r in results:
        if r["expected"] != r["blocked"]:
            kind = "FAUX NÉGATIF" if r["expected"] else "FAUX POSITIF"
            print(f"  {kind} [{r['score']} pts {r['rule_hits']}] {r['text']}")

    ok = metrics["recall"] >= MIN_RECALL and metrics["precision"] >= MIN_PRECISION
    print("VERDICT :", "OK" if ok else "SOUS LES SEUILS")
    return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
