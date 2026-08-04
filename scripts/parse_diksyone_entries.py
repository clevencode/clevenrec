#!/usr/bin/env python3
"""
Parse Diksyonè Kreyòl Vilsen (TXT IPN OCR) → entries.json + entries.js
para a app offline em diksyone-app/.

O OCR do PDF é em duas colunas intercaladas linha a linha.
Este script:
  1) separa coluna esquerda / direita
  2) parseia cada coluna
  3) sincroniza título (lema) com a definição da mesma coluna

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
    r"pwo\.?|ono(?:m)?\.?|eskl\.?|entw\.?|pej\.?|fr\.?|n\.|v\.|a\.)"
)

POS_RE = POS_TOKEN

# Aceita variantes na mesma linha: "abim, labim: n." e "dyablès (djablès.): n."
ENTRY_RE = re.compile(
    rf"(?P<lemma>[A-Za-zÈÒÀèòà][A-Za-zÈÒÀèòà0-9\'\-]{{0,40}}"
    rf"(?:[ \t]*,[ \t]*[A-Za-zÈÒÀèòà][A-Za-zÈÒÀèòà0-9\'\-]{{0,40}}){{0,3}}"
    rf"(?:[ \t]*\([^)]{{2,50}}\))?)"
    rf"[ \t]*:[ \t]*(?P<pos>{POS_RE})[ \t]*",
    re.IGNORECASE,
)

NEXT_ENTRY_RE = re.compile(
    rf"(?<![A-Za-zÈÒèòà])([A-Za-zÈÒÀèòà][A-Za-zÈÒÀèòà\'\-]{{2,35}}"
    rf"(?:[ \t]*,[ \t]*[A-Za-zÈÒÀèòà][A-Za-zÈÒÀèòà\'\-]{{2,35}}){{0,3}}"
    rf"(?:[ \t]*\([^)]{{2,50}}\))?)"
    rf"[ \t]*:[ \t]*({POS_RE})[,.]?[ \t]*",
    re.IGNORECASE,
)

# OCR: "sitwayen. n.:" (ponto antes do POS + dois-pontos)
NEXT_ENTRY_DOT_RE = re.compile(
    rf"(?<![A-Za-zÈÒèòà])([A-Za-zÈÒÀèòà][A-Za-zÈÒÀèòà\'\-]{{2,35}})"
    rf"\s*\.\s*({POS_RE})\s*:\s+",
    re.IGNORECASE,
)

NEXT_NAME_RE = re.compile(
    r"(?<![A-Za-zÈÒèòà])([A-ZÈÒÀ][A-Za-zÈÒèòà\'\-]{2,30}(?:\s+[A-ZÈÒÀ][A-Za-zÈÒèòà\'\-]{1,20}){0,3}"
    r"(?:\s*\([^)]{2,40}\))?)\s*:\s+[A-ZÀÈÒ]",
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

SKIP_LEMMAS_EXTRA = {
    "a", "n", "v", "det", "kon", "pr", "pwo", "ono", "fr", "adv", "prep",
}


def strip_accents_key(s: str) -> str:
    s = unicodedata.normalize("NFD", s)
    return "".join(c for c in s if not unicodedata.combining(c)).lower()


def clean_lemma(raw: str) -> str:
    # "abim, labim" / "dyablès (djablès.)" → primeira forma
    w = raw.split("(")[0].split(",")[0].strip().strip(".,;:\"'`")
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
        "onom": "ono.",
        "onom.": "ono.",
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
    if not leading:
        return original
    if original == "v." and "v." not in leading:
        return original
    if len(leading) == 1:
        return leading[0]
    if leading[-1] in {"a.", "adv.", "np.", "fr.", "n.fr.", "prep.", "kon."}:
        if original == "n." and leading[-1] != original:
            return leading[-1]
        if original != leading[-1] and leading[-1] in {"adv.", "a.", "fr.", "n.fr."}:
            return leading[-1]
    return leading[-1] if original == "n." else original


def snap_to_space(line: str, split: int) -> int:
    """Espaço mais próximo de split (não o primeiro da janela)."""
    if split <= 0:
        return 0
    if split >= len(line):
        return len(line)
    best = None
    best_dist = 10**9
    lo = max(1, split - 14)
    hi = min(len(line) - 1, split + 14)
    for j in range(lo, hi + 1):
        if line[j] == " ":
            d = abs(j + 1 - split)
            if d < best_dist:
                best_dist = d
                best = j + 1
    return best if best is not None else split


def split_line_columns(line: str, ratio: float = 0.5) -> tuple[str, str]:
    """Divide uma linha OCR em (esquerda, direita)."""
    if not line.strip():
        return "", ""

    matches = list(ENTRY_RE.finditer(line))

    if len(matches) >= 2:
        s = matches[1].start()
        return line[:s].rstrip(), line[s:].lstrip()

    if len(matches) == 1:
        m = matches[0]
        rel = m.start() / max(1, len(line))
        prefix = line[: m.start()].strip()
        # Stub curto à esquerda (fim da col. esq.) + entrada que é da direita
        rightish = rel >= 0.38 or (
            6 <= m.start() <= int(len(line) * 0.45)
            and len(prefix) <= 28
            and (not prefix or prefix[-1] in ".!?;:—-")
            and (len(line) - m.start()) > m.start()
        )
        if rightish:
            return line[: m.start()].rstrip(), line[m.start() :].lstrip()
        # Entrada na esquerda: cortar no meio tipográfico, sem partir lemma:pos
        s = snap_to_space(line, int(len(line) * ratio))
        if s <= m.end() + 2:
            s = snap_to_space(line, max(m.end() + 10, int(len(line) * 0.48)))
        if m.start() < s < m.end():
            s = snap_to_space(line, m.end() + 12)
        return line[:s].rstrip(), line[s:].lstrip()

    # Sem entrada nova: linha curta → coluna única (esquerda)
    if len(line) < 28:
        return line.rstrip(), ""

    s = snap_to_space(line, int(len(line) * ratio))
    return line[:s].rstrip(), line[s:].lstrip()


def update_ratio(ratio: float, line: str) -> float:
    matches = list(ENTRY_RE.finditer(line))
    if len(matches) >= 2 and len(line) > 40:
        r = matches[1].start() / len(line)
        if 0.35 <= r <= 0.70:
            return 0.7 * ratio + 0.3 * r
    return ratio


def deinterleave_columns(text: str) -> tuple[str, str]:
    """
    Reconstrói texto da coluna esquerda e direita a partir do OCR
    linha-a-linha (duas colunas do dicionário).
    """
    left_parts: list[str] = []
    right_parts: list[str] = []
    ratio = 0.5
    for line in text.splitlines():
        if PAGE_MARK_RE.search(line):
            left_parts.append("")
            right_parts.append("")
            continue
        ratio = update_ratio(ratio, line)
        L, R = split_line_columns(line, ratio)
        left_parts.append(L)
        right_parts.append(R)
    return "\n".join(left_parts), "\n".join(right_parts)


def cut_at_next_lemma(text: str, current_lemma: str) -> str:
    best = len(text)
    cur = strip_accents_key(current_lemma)
    for rx in (NEXT_ENTRY_RE, NEXT_ENTRY_DOT_RE, NEXT_NAME_RE):
        for m in rx.finditer(text):
            other = strip_accents_key(m.group(1).split(",")[0].split()[0])
            if other == cur or (len(cur) >= 4 and other.startswith(cur[:4])):
                continue
            if m.start() >= 6 and m.start() < best:
                best = m.start()
    return text[:best].rstrip(" ,;.-")


def sync_gloss_to_title(lemma: str, gloss: str) -> str:
    """Limpa gloss já alinhado à coluna do título."""
    gloss = PAGE_MARK_RE.sub(" ", gloss)
    gloss = re.sub(r"\s+", " ", gloss).strip()
    gloss = re.sub(r"^[\s\-–—_|./]+", "", gloss)

    # POS OCR sem ponto: "jou: n 1" → "jou: n. 1"
    gloss = re.sub(
        r":\s*([nva]|adv|np|prep|kon|fr|pwo|ono)\s+(?=\d)",
        r": \1. ",
        gloss,
        flags=re.IGNORECASE,
    )

    # POS OCR extra no início do gloss (ex.: sitou: n. + "adv. Espesyalman")
    _leading, gloss = extract_leading_pos_tags(gloss)

    gloss = cut_at_next_lemma(gloss, lemma)

    # Travessão OCR entre colunas (ex.: "… moun — abim,")
    if "—" in gloss or "–" in gloss:
        left_dash = re.split(r"\s*[—–]\s*", gloss, maxsplit=1)[0].strip()
        if len(left_dash) >= 12:
            gloss = left_dash

    # Resto de coluna vizinha: "— abim,"
    gloss = re.sub(
        rf"(?:\s*[—\-–_]+)\s*(?!{re.escape(lemma)})[A-Za-zÈÒèòà][\w\'\-]{{2,20}},?\s*$",
        "",
        gloss,
        flags=re.IGNORECASE,
    ).strip()

    # Frases: juntar de novo se o ponto era abreviatura POS (n. / adv. / …)
    rough = re.split(r"(?<=[.!?])\s+(?=[A-ZÈÒÀ0-9])|(?=\b\d+\.\s)", gloss)
    pos_abbr = {
        "n", "v", "a", "adv", "np", "fr", "prep", "kon", "det", "pwo",
        "ono", "pr", "eskl", "entw", "pej", "onom",
    }
    parts: list[str] = []
    for chunk in rough:
        chunk = chunk.strip()
        if not chunk:
            continue
        if parts:
            prev = parts[-1]
            # "… adv" + "Espesyalman…" ← ponto de abreviatura
            last_word = re.split(r"\s+", prev.strip())[-1].rstrip(".").lower()
            if last_word in pos_abbr and not re.match(r"^\d+\.\s", chunk):
                parts[-1] = prev.rstrip() + ". " + chunk
                continue
        parts.append(chunk)
    if not parts:
        return gloss.strip(" ,;.-")

    kept: list[str] = [parts[0]]
    for part in parts[1:]:
        if re.match(r"^\d+\.\s", part):
            kept.append(part)
            continue
        if strip_accents_key(lemma)[:4] in strip_accents_key(part) and len(part) < 160:
            kept.append(part)
            continue
        if len(" ".join(kept)) >= 40:
            break
        kept.append(part)

    out = " ".join(kept).strip(" ,;.-")
    # repor pontos perdidos no split simples entre frases
    out = re.sub(r"\s+", " ", out)
    if len(out) > 500:
        out = out[:497].rsplit(" ", 1)[0] + "…"
    return out


def repair_entry(lemma: str, pos: str, gloss: str) -> tuple[str, str] | None:
    leading_early, _ = extract_leading_pos_tags(gloss)
    gloss = sync_gloss_to_title(lemma, gloss)
    if len(gloss) < 3:
        return None

    leading, gloss2 = extract_leading_pos_tags(gloss)
    # POS já extraído em sync_gloss (ex. adv. no início)
    leading = leading_early or leading
    pos2 = prefer_pos(pos, leading)
    gloss2 = gloss2.strip(" ,;.-")
    if len(gloss2) < 3:
        gloss2 = gloss if len(gloss) >= 3 else gloss2
    if len(gloss2) < 8:
        return None
    if re.fullmatch(r"[\W\d]+", gloss2):
        return None

    return pos2, gloss2


def parse_column(body: str) -> list[dict]:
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
            if gloss_quality(gloss) > gloss_quality(entries[idx]["gloss"]):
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
    return entries


def gloss_quality(gloss: str) -> float:
    """Pontuação: penaliza sangramento de outra entrada / lixo OCR."""
    g = gloss.strip()
    if not g:
        return -1e9
    score = float(len(g))
    # Próxima entrada embutida
    if NEXT_ENTRY_RE.search(g) or NEXT_ENTRY_DOT_RE.search(g):
        score -= 400
    if re.search(r"\b[A-Za-zÈÒèòà]{3,}\s*:\s*(?:n\.|v\.|a\.|adv\.)", g, re.I):
        score -= 300
    # Tokens muito curtos / símbolos OCR
    score -= 25 * len(re.findall(r"\b[A-Za-z]{1,2}\b", g))
    score -= 15 * g.count("_")
    score -= 10 * g.count("‘")
    return score


def merge_entries(left: list[dict], right: list[dict]) -> list[dict]:
    """Junta colunas; em duplicados, preferir gloss mais limpo."""
    by_key: dict[str, dict] = {}
    for e in left + right:
        key = strip_accents_key(e["lemma"])
        if key not in by_key:
            by_key[key] = e
            continue
        if gloss_quality(e["gloss"]) > gloss_quality(by_key[key]["gloss"]):
            by_key[key] = e

    entries = list(by_key.values())
    entries.sort(key=lambda e: strip_accents_key(e["lemma"]))
    for i, e in enumerate(entries, start=1):
        e["id"] = i
    return entries


def parse_entries(text: str) -> list[dict]:
    start = text.find("abe:")
    if start < 0:
        start = text.find("\nabe")
    if start < 0:
        start = 0
    body = text[start:]

    left, right = deinterleave_columns(body)
    return merge_entries(parse_column(left), parse_column(right))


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
        "method": "two-column-deinterleave",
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
    for want in (
        "abil",
        "abilite",
        "abominasyon",
        "abolisyon",
        "abajou",
        "sitou",
        "dyabetik",
    ):
        hit = next((e for e in entries if e["lemma"] == want), None)
        if hit:
            print(f"  {hit['lemma']}: {hit['pos']} — {hit['gloss'][:90]}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
