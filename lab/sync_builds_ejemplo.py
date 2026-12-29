#!/usr/bin/env python3
"""
sync_builds_ejemplo.py — Copia data/builds.json -> lab/builds_ejemplo.json.

El simulador CLI (simulador.py) lee lab/builds_ejemplo.json. Mantenemos la fuente
unica (data/builds.json) y regeneramos este archivo para que coincida, incluidos
los DPS/EHP calculados por calcular_builds.py.
"""
from __future__ import annotations
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "data", "builds.json")
DST = os.path.join(ROOT, "lab", "builds_ejemplo.json")


def main() -> int:
    with open(SRC, "r", encoding="utf-8") as f:
        data = json.load(f)
    payload = {
        "visto_en": data.get("visto_en"),
        "metodo": data.get("metodo"),
        "nota_preciSION": data.get("nota_preciSION"),
        "nota": data.get("metodo", ""),
        "builds": data["builds"],
    }
    with open(DST, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, indent=2)
        f.write("\n")
    print(f"[OK] lab/builds_ejemplo.json regenerado ({len(data['builds'])} builds).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
