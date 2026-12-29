"""
Tests del motor de daño. Deben pasar para garantizar que el laboratorio
reproduce el ejemplo ancla verificado de la comunidad (Ice Lances Lv8 -> ~1263 DPS).
"""

import json
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))

from damage_engine import SkillInstance, DefenseProfile, compute  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(__file__))
FORMULA = json.load(open(os.path.join(ROOT, "data", "formula_dano.json")))


def test_anchor():
    a = FORMULA["ejemplo_ancla"]
    ice = SkillInstance(
        base=a["base"], added=a["added"], effectiveness=a.get("effectiveness", 1.0),
        skill_type=a.get("skill_type", "spell"), increased_pct=a["increased_pct"],
        more_pct=list(a["more_pct"]), casts_per_sec=a["casts_per_sec"],
    )
    res = compute(ice)
    # tolerancia por redondeo
    assert abs(res["dps"] - a["esperado_dps"]) < 2.0, f"DPS {res['dps']} != {a['esperado_dps']}"
    assert abs(res["per_cast"] - a["esperado_por_cast"]) < 1.0
    print(f"[OK] ancla Ice Lances: DPS={res['dps']} (esperado {a['esperado_dps']})")


def test_more_is_multiplicative():
    # +50% more dos veces => x2.25, no x2.0
    s = SkillInstance(base=100, increased_pct=0, more_pct=[50, 50])
    assert abs(s.per_cast() - 225.0) < 1e-6
    print("[OK] more es multiplicativo: 100 * 1.5 * 1.5 =", s.per_cast())


def test_increased_is_additive():
    # +50% inc dos veces => x2.0
    s = SkillInstance(base=100, increased_pct=100)
    assert abs(s.per_cast() - 200.0) < 1e-6
    print("[OK] increased es aditivo: 100 * (1+1.0) =", s.per_cast())


def test_level_scaling():
    # nivel 25 => +50% more (5 niveles x 10%)
    s = SkillInstance(base=100, increased_pct=0, level=25)
    assert abs(s.per_cast() - 150.0) < 1e-6
    print("[OK] scaling por nivel 25: 100 * 1.5 =", s.per_cast())


def test_armor_dr_cap():
    d = DefenseProfile(armor=1_000_000, life=5000)
    dr = d.armor_dr()
    assert dr <= 0.80 + 1e-9
    print(f"[OK] armor DR cap 80% respetado: {dr:.3f}")


if __name__ == "__main__":
    test_anchor()
    test_more_is_multiplicative()
    test_increased_is_additive()
    test_level_scaling()
    test_armor_dr_cap()
    print("\nTODOS LOS TESTS PASARON ✅")
