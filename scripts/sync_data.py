#!/usr/bin/env python3
"""
sync_data.py — Fuente única de verdad.

Lee todos los JSON de data/ (+ lab/builds_ejemplo.json) y genera
web/assets/js/data.js con `window.TLI_DATA = {...}`. También copia el catálogo
completo y el manifiesto a web/assets/data/ para su carga bajo demanda.

La web NO tiene datos hardcodeados: todo viene de aqui. Tras editar data/,
corre este script y despliega.
"""
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

DATA_FILES = {
    "heroes": "data/heroes.json",
    "sistemas": "data/sistemas.json",
    "formula": "data/formula_dano.json",
    "parche": "data/parche_ss14.json",
    "proximos": "data/proximos.json",
    "fuentes": "data/fuentes.json",
    "builds": "data/builds.json",
    "tiers": "data/tiers_ss14.json",
    "legendarios": "data/legendarios_ss14.json",
    "followers": "data/followers.json",
    "skills_ss14": "data/skills_ss14.json",
    "iconos": "data/iconos.json",
}


def load(rel):
    with open(os.path.join(ROOT, rel), "r", encoding="utf-8") as f:
        return json.load(f)


def main():
    data = {}
    for key, rel in DATA_FILES.items():
        data[key] = load(rel)

    out_dir = os.path.join(ROOT, "web", "assets", "js")
    os.makedirs(out_dir, exist_ok=True)
    out_path = os.path.join(out_dir, "data.js")

    header = (
        "// AUTO-GENERADO por scripts/sync_data.py — NO EDITAR A MANO.\n"
        "// Fuente unica de verdad: data/*.json\n"
        "window.TLI_DATA = "
    )
    with open(out_path, "w", encoding="utf-8") as f:
        f.write(header)
        json.dump(data, f, ensure_ascii=False, indent=2)
        f.write(";\n")

    # The large curated catalog is loaded on demand instead of inflating the
    # initial data.js bundle. Copy a minified deployment artifact into web/.
    for filename in ("lab_catalog.json", "asset_manifest.json", "reference_assets.json"):
        source = os.path.join(ROOT, "data", filename)
        if not os.path.exists(source):
            continue
        with open(source, "r", encoding="utf-8") as f:
            value = json.load(f)
        target_dir = os.path.join(ROOT, "web", "assets", "data")
        os.makedirs(target_dir, exist_ok=True)
        target = os.path.join(target_dir, filename)
        with open(target, "w", encoding="utf-8") as f:
            json.dump(value, f, ensure_ascii=False, separators=(",", ":"))
            f.write("\n")
        print(f"[OK] Generado {target} (carga bajo demanda)")

    print(f"[OK] Generado {out_path}")
    print(f"     heroes={len(data['heroes'].get('heroes', []))}, "
          f"builds={len(data['builds'].get('builds', []))}, "
          f"sistemas={len(data['sistemas'].get('sistemas', []))}")


if __name__ == "__main__":
    main()
