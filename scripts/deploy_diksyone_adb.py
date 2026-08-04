#!/usr/bin/env python3
"""
Deploy diksyone-app/ para o telemóvel via ADB (cartão SD se existir).

Pré-requisito:
  python scripts/parse_diksyone_entries.py

Uso:
  python scripts/deploy_diksyone_adb.py
  python scripts/deploy_diksyone_adb.py --dest /sdcard/DiksyoneVilsen
"""
from __future__ import annotations

import argparse
import os
import shutil
import subprocess
import sys
from pathlib import Path

APP_DIR = Path(__file__).resolve().parent.parent / "diksyone-app"
REMOTE_NAME = "DiksyoneVilsen"


def find_adb() -> str:
    which = shutil.which("adb") or shutil.which("adb.exe")
    if which:
        return which

    local = os.environ.get("LOCALAPPDATA", "")
    candidates = [
        Path(local) / "Microsoft" / "WinGet" / "Links" / "adb.exe",
    ]
    # scrcpy package often ships adb beside scrcpy.exe
    winget = Path(local) / "Microsoft" / "WinGet" / "Packages"
    if winget.is_dir():
        for p in winget.rglob("adb.exe"):
            candidates.append(p)
            break

    for c in candidates:
        if c and Path(c).is_file():
            return str(c)
    raise FileNotFoundError(
        "adb não encontrado. Instale Android platform-tools ou scrcpy (WinGet)."
    )


def run_adb(adb: str, args: list[str], timeout: int = 120) -> subprocess.CompletedProcess:
    return subprocess.run(
        [adb, *args],
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        timeout=timeout,
        check=False,
    )


def require_device(adb: str) -> str:
    r = run_adb(adb, ["devices"])
    lines = [ln.strip() for ln in (r.stdout or "").splitlines() if ln.strip()]
    devices = []
    for ln in lines[1:]:
        parts = ln.split()
        if len(parts) >= 2 and parts[1] == "device":
            devices.append(parts[0])
    if not devices:
        raise RuntimeError(
            "Nenhum telemóvel ADB em modo 'device'. "
            "Ligue USB + depuração USB e aceite o diálogo."
        )
    return devices[0]


def list_storage_roots(adb: str, serial: str) -> list[str]:
    r = run_adb(adb, ["-s", serial, "shell", "ls", "-1", "/storage"])
    roots = []
    for ln in (r.stdout or "").splitlines():
        name = ln.strip()
        if not name or name in {".", "..", "self", "emulated"}:
            continue
        # ignorar links/permissoes estranhas
        if " " in name:
            continue
        roots.append(f"/storage/{name}")
    return roots


def pick_dest(adb: str, serial: str, override: str | None) -> str:
    if override:
        return override.rstrip("/") + "/"

    sd_roots = list_storage_roots(adb, serial)
    if sd_roots:
        # preferir o primeiro volume removível
        return f"{sd_roots[0]}/{REMOTE_NAME}/"

    # fallback armazenamento interno
    return f"/sdcard/{REMOTE_NAME}/"


def ensure_remote_dir(adb: str, serial: str, dest: str) -> None:
    r = run_adb(adb, ["-s", serial, "shell", "mkdir", "-p", dest.rstrip("/")])
    if r.returncode != 0:
        err = (r.stderr or r.stdout or "").strip()
        raise RuntimeError(f"Não foi possível criar {dest}: {err}")


def push_app(adb: str, serial: str, dest: str) -> None:
    required = ["index.html", "app.js", "styles.css", "data/entries.js"]
    for rel in required:
        if not (APP_DIR / rel).is_file():
            raise FileNotFoundError(
                f"Falta {APP_DIR / rel}. Corre: python scripts/parse_diksyone_entries.py"
            )

    # push pasta inteira
    r = run_adb(
        adb,
        ["-s", serial, "push", str(APP_DIR) + os.sep + ".", dest],
        timeout=600,
    )
    out = (r.stdout or "") + (r.stderr or "")
    print(out.strip())
    if r.returncode != 0:
        raise RuntimeError(f"adb push falhou (code {r.returncode})")


def main() -> int:
    ap = argparse.ArgumentParser(
        description="Push Diksyonè Vilsen app para SD/telemóvel via ADB"
    )
    ap.add_argument("--dest", default="", help="Caminho remoto (ex. /sdcard/DiksyoneVilsen)")
    ap.add_argument("--adb", default="", help="Caminho para adb.exe")
    args = ap.parse_args()

    if not APP_DIR.is_dir():
        print(f"Pasta da app em falta: {APP_DIR}", file=sys.stderr)
        return 1

    adb = args.adb or find_adb()
    print(f"adb: {adb}")
    serial = require_device(adb)
    print(f"device: {serial}")

    dest = pick_dest(adb, serial, args.dest or None)
    print(f"destino: {dest}")
    ensure_remote_dir(adb, serial, dest)
    push_app(adb, serial, dest)

    index = dest.rstrip("/") + "/index.html"
    print()
    print("OK — Diksyonè Vilsen no telemóvel.")
    print(f"Abrir no gestor de ficheiros ou browser:")
    print(f"  {index}")
    print(f"  file://{index}")
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception as err:
        print(f"ERRO: {err}", file=sys.stderr)
        raise SystemExit(1)
