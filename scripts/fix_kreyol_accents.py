#!/usr/bin/env python3
"""
Normaliza acentos do OCR para a ortografia oficial do kreyòl ayisyen (IPN, 1979/80).

Alfabeto relevante: a, an, e, è, en, i, o, ò, on, ou, oun, …
Não existem no IPN: é, â, ê, î, ô, û, á, ó, etc. (acentos franceses).
"""
from __future__ import annotations

import argparse
import re
import unicodedata
from pathlib import Path

# Caracteres acentuados permitidos no kreyòl IPN (além das letras latinas básicas)
ALLOWED_EXTRA = set("èòÈÒàÀ")  # à aparece em alguns textos; è/ò são oficiais

# Mapa: glifo OCR/francês → forma IPN
CHAR_MAP = str.maketrans(
    {
        # e aberto / fechado: OCR francês usa é/ê onde o livro tem è (ou e)
        "é": "è",
        "É": "È",
        "ê": "è",
        "Ê": "È",
        "ë": "e",
        "Ë": "E",
        # o aberto: OCR lê ò como ô/ó
        "ô": "ò",
        "Ô": "Ò",
        "ó": "ò",
        "Ó": "Ò",
        "ö": "o",
        "Ö": "O",
        # a / i / u com acento francês → base (IPN não usa)
        "â": "a",
        "Â": "A",
        "á": "a",
        "Á": "A",
        "ä": "a",
        "Ä": "A",
        "î": "i",
        "Î": "I",
        "í": "i",
        "Í": "I",
        "ï": "i",
        "Ï": "I",
        "û": "u",
        "Û": "U",
        "ú": "u",
        "Ú": "U",
        "ù": "u",
        "Ù": "U",
        "ü": "u",
        "Ü": "U",
        "ÿ": "y",
        "Ÿ": "Y",
        # outros lixo OCR frequente
        "ñ": "n",
        "Ñ": "N",
        "ç": "s",  # raro; em kreyòl costuma ser s (français→kreyòl)
        "Ç": "S",
    }
)

# Correções lexicais frequentes neste dicionário (após mapa de chars)
WORD_FIXES = {
    # título / meta
    "diksyone": "diksyonè",
    "diksyoné": "diksyonè",
    "kreyol": "kreyòl",
    "kreyôl": "kreyòl",
    "kreyèl": "kreyòl",  # OCR leu ò como é
    "kreyél": "kreyòl",
    "ayisyen": "ayisyen",
    "ayiti": "ayiti",
    "potoprens": "pòtoprens",
    "pôtoprens": "pòtoprens",
    "féquière": "féquière",  # nome próprio FR — restaurar
    "fèquière": "féquière",
    "féquière": "féquière",
    # abreviações
    "adveb": "advèb",
    # palavras comuns Vilsen
    "twazyem": "twazyèm",
    "twazyém": "twazyèm",
    "vokabile": "vokabilè",
    "vokabilé": "vokabilè",
}


def normalize_kreyol(text: str) -> str:
    text = unicodedata.normalize("NFC", text)

    # Preservar marcadores de página do OCR
    page_markers: list[str] = []
    def stash_page(m: re.Match[str]) -> str:
        page_markers.append(m.group(0))
        return f"\x00PAGE{len(page_markers)-1}\x00"

    text = re.sub(r"----- Página \d+ / \d+ -----", stash_page, text)

    text = text.translate(CHAR_MAP)

    def repl_word(m: re.Match[str]) -> str:
        w = m.group(0)
        key = w.lower()
        key2 = key.translate(CHAR_MAP)
        fix = WORD_FIXES.get(key) or WORD_FIXES.get(key2)
        if not fix:
            return w
        if w.isupper():
            return fix.upper()
        if w[0].isupper():
            return fix[0].upper() + fix[1:]
        return fix

    text = re.sub(r"[A-Za-zÀ-ÿÈÒèòàÉéÔô]+", repl_word, text)

    for i, marker in enumerate(page_markers):
        text = text.replace(f"\x00PAGE{i}\x00", marker)
    return text


def main() -> int:
    ap = argparse.ArgumentParser(description="Corrige acentos OCR → ortografia kreyòl IPN")
    ap.add_argument(
        "--in",
        dest="inp",
        default=r"C:\Users\Clevy\Downloads\diksyone-kreyol-vilsen.txt",
    )
    ap.add_argument(
        "--out",
        default=str(
            Path(__file__).resolve().parent.parent
            / "diksyone-app"
            / "source"
            / "diksyone-kreyol-vilsen-ipn.txt"
        ),
    )
    args = ap.parse_args()

    src = Path(args.inp)
    dst = Path(args.out)
    raw = src.read_text(encoding="utf-8", errors="replace")
    fixed = normalize_kreyol(raw)
    dst.write_text(fixed, encoding="utf-8", newline="\n")

    # estatísticas
    def count_bad(s: str) -> dict[str, int]:
        bad = "éÉêÊâÂîÎôÔûÛáÁóÓúÚäëïöü"
        return {c: s.count(c) for c in bad if c in s}

    before = count_bad(raw)
    after = count_bad(fixed)
    print(f"Entrada:  {src} ({len(raw):,} chars)")
    print(f"Saida:    {dst} ({len(fixed):,} chars)")
    print(f"Acentos FR antes: {sum(before.values())} {before}")
    print(f"Acentos FR depois: {sum(after.values())} {after}")
    print(f"è count: {fixed.count('è')} | ò count: {fixed.count('ò')}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
