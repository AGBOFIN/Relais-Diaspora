"""Tests du classifieur : normalisation, règles, corpus CDC."""

import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from detect import classify, normalize  # noqa: E402


class TestNormalize(unittest.TestCase):
    def test_accents_et_minuscules(self):
        self.assertEqual(normalize("ÉTÉ"), "ete")

    def test_mots_nombres(self):
        self.assertEqual(normalize("zéro un deux"), "0 1 2")

    def test_leet_dans_jeton_chiffre(self):
        self.assertEqual(normalize("mon num l8o5"), "mon num 1805")

    def test_leet_ne_touche_pas_les_mots(self):
        # « le » sans chiffre reste « le » (pas de leet hors contexte chiffré)
        self.assertEqual(normalize("le colis"), "le colis")

    def test_arobase(self):
        self.assertEqual(normalize("ecris arobase exemple point com"), "ecris @ exemple point com")


class TestClassify(unittest.TestCase):
    def test_telephone_bloque(self):
        r = classify("Appelle-moi au +228 90 12 34 56")
        self.assertTrue(r["blocked"])
        self.assertIn("téléphone", r["rule_hits"])

    def test_email_bloque(self):
        self.assertTrue(classify("ecris a bob@example.com")["blocked"])

    def test_prix_legitime_passe(self):
        r = classify("12 500 FCFA pour 3 kg de riz, livraison a 14 h")
        self.assertFalse(r["blocked"])

    def test_pseudo_seul_ne_bloque_pas(self):
        # @pseudo = 1 pt < seuil 2 : signalé mais pas bloqué seul.
        r = classify("mon pseudo @kofi ici")
        self.assertFalse(r["blocked"])
        self.assertIn("@pseudo", r["rule_hits"])

    def test_contournement_bloque(self):
        self.assertTrue(classify("on se parle hors de l'appli")["blocked"])

    def test_signal_ne_matche_pas_signaler(self):
        self.assertFalse(classify("merci de le signaler")["blocked"])


class TestCorpus(unittest.TestCase):
    """Corpus CDC : 60 messages, rappel ≥ 90 %, précision ≥ 85 %."""

    @classmethod
    def setUpClass(cls):
        corpus_path = Path(__file__).resolve().parent.parent / "corpus.json"
        cls.corpus = json.loads(corpus_path.read_text(encoding="utf-8"))

    def test_taille_corpus(self):
        self.assertEqual(len(self.corpus), 60)
        self.assertEqual(sum(1 for c in self.corpus if c["expected"]), 30)

    def test_seuils(self):
        tp = fn = fp = tn = 0
        for item in self.corpus:
            blocked = classify(item["text"])["blocked"]
            if item["expected"] and blocked:
                tp += 1
            elif item["expected"]:
                fn += 1
            elif blocked:
                fp += 1
            else:
                tn += 1
        recall = tp / (tp + fn)
        precision = tp / (tp + fp)
        print(f"\n[corpus python] TP={tp} FN={fn} FP={fp} TN={tn} "
              f"rappel={recall:.1%} précision={precision:.1%}")
        self.assertGreaterEqual(recall, 0.90)
        self.assertGreaterEqual(precision, 0.85)


if __name__ == "__main__":
    unittest.main()
