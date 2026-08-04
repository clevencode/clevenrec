#!/usr/bin/env python3
"""Analyze lemma↔gloss sync after two-column deinterleave."""
from __future__ import annotations

import json
import re
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ENT = ROOT / "diksyone-app" / "data" / "entries.json"


def fold(s: str) -> str:
    s = unicodedata.normalize("NFD", s)
    return "".join(c for c in s if not unicodedata.combining(c)).lower()


def main() -> None:
    entries = json.loads(ENT.read_text(encoding="utf-8"))
    print("entries", len(entries))

    # glosses that still look like they contain another entry header
    bleed = []
    for e in entries:
        if re.search(
            r"(?<![A-Za-zÈÒèòà])[A-Za-zÈÒÀèòà][A-Za-zÈÒèòà\'\-]{2,20}\s*:\s*(?:n\.|v\.|a\.|adv\.)",
            e["gloss"],
            re.I,
        ):
            bleed.append(e)

    print("gloss_still_has_next_entry", len(bleed))
    for e in bleed[:15]:
        print(f"  {e['lemma']}: {e['gloss'][:110]}")

    # show key samples
    print("\n--- samples ---")
    for want in (
        "abil",
        "abilite",
        "abim",
        "abominasyon",
        "abolisyon",
        "abajou",
        "abònman",
        "absante",
        "sitou",
    ):
        hit = next((e for e in entries if fold(e["lemma"]) == fold(want)), None)
        if hit:
            print(f"{hit['lemma']} [{hit['pos']}]: {hit['gloss'][:130]}")
        else:
            print(f"{want}: MISSING")


if __name__ == "__main__":
    main()
