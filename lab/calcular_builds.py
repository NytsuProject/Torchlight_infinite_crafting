#!/usr/bin/env python3
"""
calcular_builds.py — Inyecta DPS/EHP calculados (por lab/damage_engine.py) en data/builds.json.

Lee data/builds.json, calcula cada build con el motor canónico, y escribe los
resultados en estimacion.dps / estimacion.ehp. Los perfiles defensivo se definen
por build (life/armor/resist) a partir de guias SS14; quedan documentados en el JSON.

Uso: python3 lab/calcular_builds.py [--write]   (sin --write solo imprime)
"""
from __future__ import annotations
import json
import os
import sys
from typing import Any, Dict

from damage_engine import SkillInstance, DefenseProfile, compute

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BUILD_PATH = os.path.join(ROOT, "data", "builds.json")

# Perfiles defensivo representativos por build (de guias SS14).
# life: pool de defensa base; armor: armor neto; resist_pct: resistencia elemental; phys_portion: fraccion físico.
DEF_PROFILES = {
    "youga3_hounds_fangs":    {"life": 4500, "armor": 8000,  "resist_pct": 75, "phys_portion": 0.6},
    "youga3_dynasty":         {"life": 4000, "armor": 6000,  "resist_pct": 75, "phys_portion": 0.4},
    "erika1_thunder_spike":   {"life": 3500, "armor": 9000,  "resist_pct": 75, "phys_portion": 0.6},
    "gemma2_chromatic_shot":  {"life": 3000, "armor": 5000,  "resist_pct": 75, "phys_portion": 0.2},
    "selena2_frost_terra":    {"life": 3500, "armor": 6000,  "resist_pct": 75, "phys_portion": 0.2},
    "rehan2_frost_spike":     {"life": 4500, "armor": 11000, "resist_pct": 75, "phys_portion": 0.7},
}


def load_builds() -> Dict[str, Any]:
    with open(BUILD_PATH, "r", encoding="utf-8") as f:
        return json.load(f)


def calc_one(b: Dict[str, Any]) -> Dict[str, Any]:
    s = b["skill"]
    skill = SkillInstance(
        base=float(s["base"]),
        added=float(s.get("added", 0) or 0),
        effectiveness=float(s.get("effectiveness", 1.0) or 1.0),
        skill_type=s.get("skill_type", "spell"),
        increased_pct=float(s.get("increased_pct", 0) or 0),
        more_pct=[float(m) for m in (s.get("more_pct") or [])],
        crit_chance=float(s.get("crit_chance", 0) or 0),
        crit_mult_pct=float(s.get("crit_mult_pct", 200) or 200),
        casts_per_sec=float(s.get("casts_per_sec", 1) or 1),
        level=int(s.get("level", 20) or 20),
    )
    res = compute(skill)

    # EHP
    dp = DEF_PROFILES.get(b["id"], {"life": 4000, "armor": 8000, "resist_pct": 75, "phys_portion": 0.5})
    defense = DefenseProfile(life=dp["life"], armor=dp["armor"], resist_pct=dp["resist_pct"], phys_portion=dp["phys_portion"])
    ehp = defense.ehp()

    return {
        "dps": res["dps"],
        "ehp": round(ehp, 1),
        "per_cast": res["expected_per_cast"],
        "base_total": res["base_total"],
        "confianza": b.get("estimacion", {}).get("confianza", "media-alta"),
    }


def main() -> int:
    data = load_builds()
    results = {}
    for b in data["builds"]:
        results[b["id"]] = calc_one(b)
        print(f"{b['id']:26s}  DPS={results[b['id']]['dps']:>12,.1f}   "
              f"perCast={results[b['id']]['per_cast']:>10,.1f}   EHP={results[b['id']]['ehp']:>10,.0f}")

    if "--write" in sys.argv:
        for b in data["builds"]:
            est = b.setdefault("estimacion", {})
            est["dps"] = results[b["id"]]["dps"]
            est["ehp"] = results[b["id"]]["ehp"]
            est["per_cast"] = results[b["id"]]["per_cast"]
            est["base_total"] = results[b["id"]]["base_total"]
        with open(BUILD_PATH, "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, indent=2)
            f.write("\n")
        print("\n[OK] builds.json actualizado con DPS/EHP calculados.")
    else:
        print("\n(Solo impresion. Usa --write para guardar.)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
