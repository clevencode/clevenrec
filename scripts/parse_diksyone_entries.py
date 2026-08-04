#!/usr/bin/env python3
"""
Parse Diksyonè Kreyòl Vilsen (TXT IPN OCR) → entries.json + entries.js
para a app offline em diksyone-app/.

Inclui correção de categorias (n./v./a./…) mal colocadas pelo OCR.

Uso:
  python scripts/parse_diksyone_entries.py
  python scripts/parse_diksyone_entries.py --in PATH --out-dir diksyone-app/data
"""
from __future__ import annotations

import argparse
import json
import re
import unicodedata
from pathlib import Path

POS_TOKEN = (
    r"(?:n\s*fr\.?|n\.fr\.?|adv\.?|np\.?|prep\.?|pr\.?|kon\.?|det\.?|"
    r"pwo\.?|ono\.?|eskl\.?|entw\.?|pej\.?|fr\.?|n\.|v\.|a\.)"
)

POS_RE = POS_TOKEN

ENTRY_RE = re.compile(
    rf"(?P<lemma>[A-Za-zÈÒÀèòà][A-Za-zÈÒÀèòà0-9\'\-]{{0,40}})\s*:\s*(?P<pos>{POS_RE})\s*",
    re.IGNORECASE,
)

# Próxima entrada embutida no gloss (sangria de coluna OCR)
NEXT_ENTRY_RE = re.compile(
    rf"(?<![A-Za-zÈÒèòà])([A-Za-zÈÒÀèòà][A-Za-zÈÒÀèòà\'\-]{{2,35}})\s*:\s*({POS_RE})\s+",
    re.IGNORECASE,
)

LEADING_POS_RE = re.compile(
    rf"^(?:{POS_TOKEN})(?:\s+(?:{POS_TOKEN})){{0,3}}\s*",
    re.IGNORECASE,
)

PAGE_MARK_RE = re.compile(
    r"-----?\s*P[aá]gina\s+\d+\s*/\s*\d+\s*-----?|"
    r"-----?\s*Pagina\s+\d+.*?-----?",
    re.IGNORECASE | re.DOTALL,
)

SKIP_LEMMAS = {
    "abreviyasyon",
    "entwodiksyon",
    "title",
    "url",
    "site",
    "isbn",
    "copyright",
    "pagina",
    "página",
    "np",
    "eltr",
    "fir",
    "otè",
}

# lemas demasiado genéricos / lixo de parsing
SKIP_LEMMAS_EXTRA = {
    "a", "n", "v", "det", "kon", "pr", "pwo", "ono", "fr", "adv", "prep",
}


def strip_accents_key(s: str) -> str:
    s = unicodedata.normalize("NFD", s)
    return "".join(c for c in s if not unicodedata.combining(c)).lower()


def clean_lemma(raw: str) -> str:
    w = raw.strip().strip(".,;:\"'`")
    w = re.sub(r"\s+", "", w)
    return w


def normalize_pos(pos: str) -> str:
    p = re.sub(r"\s+", "", (pos or "").lower())
    p = p.replace("nfr.", "n.fr.").replace("nfr", "n.fr.")
    mapping = {
        "pr.": "prep.",
        "pr": "prep.",
        "prep": "prep.",
        "adv": "adv.",
        "np": "np.",
        "kon": "kon.",
        "det": "det.",
        "pwo": "pwo.",
        "ono": "ono.",
        "fr": "fr.",
        "n.fr": "n.fr.",
        "n.": "n.",
        "v.": "v.",
        "a.": "a.",
        "adv.": "adv.",
        "np.": "np.",
        "prep.": "prep.",
        "kon.": "kon.",
        "det.": "det.",
        "pwo.": "pwo.",
        "ono.": "ono.",
        "fr.": "fr.",
        "n.fr.": "n.fr.",
        "eskl.": "eskl.",
        "entw.": "entw.",
        "pej.": "pej.",
    }
    if p in mapping:
        return mapping[p]
    if not p.endswith("."):
        p = p + "."
    return mapping.get(p, p)


def extract_leading_pos_tags(gloss: str) -> tuple[list[str], str]:
    """Remove POS no início do gloss (ex.: 'a. Moun…' ou 'n. a. degrade…')."""
    tags: list[str] = []
    rest = gloss.strip()
    while True:
        m = re.match(rf"^({POS_TOKEN})\s*", rest, flags=re.IGNORECASE)
        if not m:
            break
        tags.append(normalize_pos(m.group(1)))
        rest = rest[m.end() :].lstrip(" .;,-/")
        if len(tags) >= 4:
            break
    return tags, rest


def prefer_pos(original: str, leading: list[str]) -> str:
    """Escolhe a categoria descritiva mais fiável."""
    if not leading:
        return original

    # Verbo OCR com lixo "n. a." à frente — manter v.
    if original == "v." and "v." not in leading:
        return original

    # Se só há uma tag à frente, prevalece (corrige n.→adv., etc.)
    if len(leading) == 1:
        return leading[0]

    # Sequências comuns OCR: "n. a." → adjetivo
    if leading[-1] in {"a.", "adv.", "np.", "fr.", "n.fr.", "prep.", "kon."}:
        if original == "n." and leading[-1] != original:
            return leading[-1]
        if original != leading[-1] and leading[-1] in {"adv.", "a.", "fr.", "n.fr."}:
            return leading[-1]

    return leading[-1] if original == "n." else original


def clean_gloss(text: str) -> str:
    text = PAGE_MARK_RE.sub(" ", text)
    text = re.sub(r"\s+", " ", text).strip()
    text = re.sub(r"^[\s\-–—|./]+", "", text)

    # Cortar na próxima entrada embutida (coluna vizinha)
    m = NEXT_ENTRY_RE.search(text)
    if m and m.start() > 12:
        text = text[: m.start()].rstrip(" ,;.-")

    # Cortar lixo extremo
    if len(text) > 600:
        text = text[:597].rsplit(" ", 1)[0] + "…"
    return text.strip(" ,;.-")


def repair_entry(lemma: str, pos: str, gloss: str) -> tuple[str, str] | None:
    gloss = clean_gloss(gloss)
    if len(gloss) < 3:
        return None

    leading, gloss2 = extract_leading_pos_tags(gloss)
    pos2 = prefer_pos(pos, leading)
    gloss2 = gloss2.strip(" ,;.-")
    if len(gloss2) < 3:
        # se ao remover POS ficou curto, manter gloss original sem tags
        gloss2 = gloss if len(gloss) >= 3 else gloss2
    if len(gloss2) < 3:
        return None

    # Gloss ainda a começar por "1." ok; rejeitar só lixo
    if re.fullmatch(r"[\W\d]+", gloss2):
        return None

    return pos2, gloss2


def parse_entries(text: str) -> list[dict]:
    start = text.find("abe:")
    if start < 0:
        start = text.find("\nabe")
    if start < 0:
        start = 0
    body = text[start:]

    matches = list(ENTRY_RE.finditer(body))
    entries: list[dict] = []
    seen: dict[str, int] = {}

    for i, m in enumerate(matches):
        lemma = clean_lemma(m.group("lemma"))
        if len(lemma) < 2 or len(lemma) > 28:
            continue
        low = lemma.lower()
        if low in SKIP_LEMMAS or low in SKIP_LEMMAS_EXTRA:
            continue
        if re.search(r"\d", low):
            continue

        pos = normalize_pos(m.group("pos"))
        end = matches[i + 1].start() if i + 1 < len(matches) else len(body)
        raw_gloss = body[m.end() : end]
        repaired = repair_entry(low, pos, raw_gloss)
        if not repaired:
            continue
        pos, gloss = repaired

        key = strip_accents_key(low)
        if key in seen:
            idx = seen[key]
            # substituir se gloss novo for claramente melhor
            if len(gloss) > len(entries[idx]["gloss"]) + 30:
                entries[idx] = {
                    "id": entries[idx]["id"],
                    "lemma": low,
                    "pos": pos,
                    "gloss": gloss,
                    "raw": f"{lemma}: {pos} {gloss}",
                }
            continue

        seen[key] = len(entries)
        entries.append(
            {
                "id": len(entries) + 1,
                "lemma": low,
                "pos": pos,
                "gloss": gloss,
                "raw": f"{lemma}: {pos} {gloss}",
            }
        )

    entries.sort(key=lambda e: strip_accents_key(e["lemma"]))
    for i, e in enumerate(entries, start=1):
        e["id"] = i
    return entries


def main() -> int:
    ap = argparse.ArgumentParser(description="Parse Diksyonè TXT → JSON/JS")
    ap.add_argument(
        "--in",
        dest="inp",
        default=str(
            Path(__file__).resolve().parent.parent
            / "diksyone-app"
            / "source"
            / "diksyone-kreyol-vilsen-ipn.txt"
        ),
    )
    ap.add_argument(
        "--out-dir",
        default=str(Path(__file__).resolve().parent.parent / "diksyone-app" / "data"),
    )
    args = ap.parse_args()

    src = Path(args.inp)
    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    text = src.read_text(encoding="utf-8", errors="replace")
    entries = parse_entries(text)

    json_path = out_dir / "entries.json"
    js_path = out_dir / "entries.js"

    json_path.write_text(
        json.dumps(entries, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )
    js_path.write_text(
        "window.ENTRIES = "
        + json.dumps(entries, ensure_ascii=False, separators=(",", ":"))
        + ";\n",
        encoding="utf-8",
    )

    from collections import Counter

    pos_c = Counter(e["pos"] for e in entries)
    meta = {
        "source": str(src),
        "count": len(entries),
        "pos": dict(pos_c.most_common()),
        "sample": [e["lemma"] for e in entries[:8]],
    }
    (out_dir / "meta.json").write_text(
        json.dumps(meta, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )

    print(f"Fonte: {src}")
    print(f"Entradas: {len(entries)}")
    print(f"POS: {pos_c.most_common(12)}")
    print(f"JSON: {json_path} ({json_path.stat().st_size:,} bytes)")
    print(f"JS:   {js_path} ({js_path.stat().st_size:,} bytes)")
    # amostras de correção
    for want in ("sitou", "dyabetik", "efektif", "dejenere"):
        hit = next((e for e in entries if e["lemma"] == want), None)
        if hit:
            print(f"  {hit['lemma']}: {hit['pos']} — {hit['gloss'][:70]}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
