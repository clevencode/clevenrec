#!/usr/bin/env python3
"""OCR Diksyonè Kreyòl Vilsen PDF → UTF-8 TXT."""
from __future__ import annotations

import argparse
import os
import sys
import time
from pathlib import Path

import fitz
import pytesseract
from PIL import Image

# Common Windows install path (UB Mannheim)
_TESS_CANDIDATES = [
    r"C:\Program Files\Tesseract-OCR\tesseract.exe",
    r"C:\Program Files (x86)\Tesseract-OCR\tesseract.exe",
]


def find_tesseract() -> str:
    for p in _TESS_CANDIDATES:
        if os.path.isfile(p):
            return p
    which = os.environ.get("PATH", "")
    for folder in which.split(os.pathsep):
        cand = Path(folder) / "tesseract.exe"
        if cand.is_file():
            return str(cand)
    raise FileNotFoundError("tesseract.exe não encontrado. Instale Tesseract-OCR.")


def ocr_page(page: fitz.Page, zoom: float, lang: str, tessdata_dir: str | None = None) -> str:
    # Prefer embedded text when present
    embedded = (page.get_text("text") or "").strip()
    if len(embedded) > 40:
        return embedded

    pix = page.get_pixmap(matrix=fitz.Matrix(zoom, zoom), alpha=False)
    img = Image.frombytes("RGB", (pix.width, pix.height), pix.samples)
    # fra+eng: kreyòl partilha alfabeto/acentos com francês
    cfg_parts = ["--psm", "6"]
    if tessdata_dir:
        cfg_parts = ["--tessdata-dir", tessdata_dir, "--psm", "6"]
    text = pytesseract.image_to_string(img, lang=lang, config=" ".join(cfg_parts))
    return (text or "").strip()


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument(
        "--pdf",
        default=r"C:\Users\Clevy\Downloads\diksyone-kreyol-vilsen.pdf",
    )
    ap.add_argument(
        "--out",
        default=r"C:\Users\Clevy\Downloads\diksyone-kreyol-vilsen.txt",
    )
    ap.add_argument("--start", type=int, default=1, help="1-based first page")
    ap.add_argument("--end", type=int, default=0, help="1-based last page (0=all)")
    ap.add_argument("--zoom", type=float, default=2.0)
    ap.add_argument("--lang", default="fra+eng")
    ap.add_argument(
        "--tessdata",
        default=str(Path(__file__).resolve().parent.parent / ".tessdata"),
        help="Pasta com *.traineddata",
    )
    ap.add_argument("--resume", action="store_true", help="Append from last progress")
    args = ap.parse_args()

    tess = find_tesseract()
    pytesseract.pytesseract.tesseract_cmd = tess
    tessdata = Path(args.tessdata)
    # Nao definir TESSDATA_PREFIX: usamos --tessdata-dir apontando para a pasta com *.traineddata
    print(f"tesseract: {tess}", flush=True)
    print(f"tessdata-dir: {tessdata if tessdata.is_dir() else '(default)'}", flush=True)

    pdf_path = Path(args.pdf)
    out_path = Path(args.out)
    progress_path = out_path.with_suffix(out_path.suffix + ".progress")

    if not pdf_path.is_file():
        print(f"PDF não encontrado: {pdf_path}", file=sys.stderr)
        return 1

    doc = fitz.open(str(pdf_path))
    total = len(doc)
    start = max(1, args.start)
    end = args.end if args.end > 0 else total
    end = min(end, total)

    resume_from = start
    if args.resume and progress_path.is_file():
        try:
            resume_from = max(start, int(progress_path.read_text(encoding="utf-8").strip()) + 1)
        except ValueError:
            resume_from = start

    mode = "a" if (args.resume and out_path.is_file() and resume_from > start) else "w"
    print(
        f"OCR paginas {resume_from}-{end} / {total} -> {out_path} (mode={mode})",
        flush=True,
    )

    t0 = time.time()
    done = 0
    with out_path.open(mode, encoding="utf-8", newline="\n") as fh:
        if mode == "w":
            fh.write("Diksyonè Kreyòl Vilsen — OCR (Tesseract)\n")
            fh.write(f"Fonte: {pdf_path}\n")
            fh.write(f"Idioma OCR: {args.lang}\n")
            fh.write("=" * 60 + "\n\n")

        for page_no in range(resume_from, end + 1):
            page = doc[page_no - 1]
            try:
                text = ocr_page(
                    page,
                    args.zoom,
                    args.lang,
                    str(tessdata) if tessdata.is_dir() else None,
                )
            except Exception as err:
                text = f"[ERRO OCR página {page_no}: {err}]"
            fh.write(f"\n\n----- Página {page_no} / {total} -----\n\n")
            fh.write(text if text else "[sem texto]")
            fh.write("\n")
            fh.flush()
            progress_path.write_text(str(page_no), encoding="utf-8")
            done += 1
            elapsed = time.time() - t0
            rate = elapsed / done
            remaining = (end - page_no) * rate
            print(
                f"[{page_no}/{end}] {len(text)} chars | "
                f"{elapsed/60:.1f} min decorridos | ~{remaining/60:.1f} min restantes",
                flush=True,
            )

    doc.close()
    elapsed = time.time() - t0
    print(f"Concluido: {out_path} ({done} paginas em {elapsed/60:.1f} min)", flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
