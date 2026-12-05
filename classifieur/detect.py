"""Classifieur de contacts — chaîne ADR-002.

Normaliser → règles + dictionnaire → score pondéré → décision → journal.
Entièrement stdlib : aucune dépendance externe.

Usage ::

    from classifieur.detect import classify
    r = classify("Mon numéro : +228 90 12 34 56")
    # {'blocked': True, 'score': 4, 'rule_hits': ['téléphone', 'contournement']? ...}
"""

from __future__ import annotations

import re
import unicodedata

# ---------------------------------------------------------------------------
# 1. Normalisation
# ---------------------------------------------------------------------------

# Mots-nombres FR/EN → chiffres (mots entiers uniquement).
_NUMBER_WORDS = {
    "zero": "0", "oh": "0",
    "un": "1", "une": "1", "one": "1",
    "deux": "2", "two": "2",
    "trois": "3", "three": "3",
    "quatre": "4", "four": "4",
    "cinq": "5", "five": "5",
    "six": "6",
    "sept": "7", "seven": "7",
    "huit": "8", "eight": "8",
    "neuf": "9", "nine": "9",
}
_NUMBER_RE = re.compile(
    r"\b(" + "|".join(sorted(_NUMBER_WORDS, key=len, reverse=True)) + r")\b"
)

# Leetspeak dans les jetons contenant déjà un chiffre : l8o5 → 1805.
_LEET_TOKEN_RE = re.compile(r"\b(?=\w*\d)\w+\b")
_LEET = str.maketrans({"o": "0", "O": "0", "l": "1", "I": "1", "i": "1", "s": "5", "S": "5"})

_WS_RE = re.compile(r"\s+")


def normalize(text: str) -> str:
    """Normalise un message avant application des règles.

    - minuscules, suppression des accents (NFKD)
    - « arobase » / « at » → « @ »
    - mots-nombres FR/EN → chiffres
    - leetspeak dans les jetons chiffrés (o→0, l/i→1, s→5)
    - espaces compactés
    """
    t = unicodedata.normalize("NFKD", text)
    t = "".join(c for c in t if not unicodedata.combining(c))
    t = t.lower()
    t = re.sub(r"\barobase\b|\bat\b(?=\s)", "@", t)
    t = _NUMBER_RE.sub(lambda m: _NUMBER_WORDS[m.group(1)], t)
    t = _LEET_TOKEN_RE.sub(lambda m: m.group(0).translate(_LEET), t)
    t = _WS_RE.sub(" ", t).strip()
    return t


# ---------------------------------------------------------------------------
# 2. Règles pondérées
# ---------------------------------------------------------------------------

_RULES: list[tuple[str, re.Pattern[str], int]] = [
    ("e-mail", re.compile(r"[\w.+-]+@[\w-]+\.[\w.]+"), 2),
    ("lien", re.compile(r"https?://|www\."), 2),
    ("téléphone", re.compile(r"(\+|00)?\d[\d\s.\-]{7,}\d"), 2),
    (
        "application de contact",
        re.compile(
            r"whats\s?app|\btelegram\b|\bfacebook\b|\binstagram\b|\binsta\b"
            r"|\btiktok\b|\bsnapchat\b|\bdiscord\b|\bsignal\b"
        ),
        2,
    ),
    ("@pseudo", re.compile(r"(?<![\w.+-])@[a-z0-9_]{3,}"), 1),
    (
        "contournement",
        re.compile(
            r"(hors|en dehors)\s+(de\s+|du\s+|des\s+|de la\s+|d'|l'|la\s+|le\s+)?"
            r"(l'appli|l'application|la plateforme|le site|plateforme|site)"
        ),
        2,
    ),
    # Demande de contact adressée à un « responsable » (ADR-002).
    ("contact responsable", re.compile(r"\b(responsable|moderateur|admin)\b.{0,30}\b(contact|ecris|parle)"), 2),
]

# Seuil : toute règle à 2 points suffit à bloquer ; @pseudo seul (1 pt) non.
THRESHOLD = 2


def classify(text: str) -> dict:
    """Classe un message : bloque s'il contient des coordonnées.

    Retourne un dict audit-friendly : decision, score, rule_hits,
    normalized (texte normalisé, jamais le brut).
    """
    normalized = normalize(text)
    hits: list[str] = []
    score = 0
    for label, pattern, weight in _RULES:
        if pattern.search(normalized):
            hits.append(label)
            score += weight
    return {
        "blocked": score >= THRESHOLD,
        "decision": "block" if score >= THRESHOLD else "allow",
        "score": score,
        "threshold": THRESHOLD,
        "rule_hits": hits,
        "normalized": normalized,
    }
