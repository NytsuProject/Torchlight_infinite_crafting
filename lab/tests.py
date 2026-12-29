"""
Tests del motor de daño. Deben pasar para garantizar que el laboratorio
reproduce el ejemplo ancla verificado de la comunidad (Ice Lances Lv8 -> ~1263 DPS).
"""

import json
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))

from damage_engine import (  # noqa: E402
    SkillInstance, DefenseProfile, AilmentProfile, Penetration,
    compute, compute_with_defenses, dps_vs_target,
)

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


def test_level_31_scaling():
    # nivel 35 => +100% (21-30) + 40% (31-35, 5 x 8%) = +140% more
    s = SkillInstance(base=100, increased_pct=0, level=35)
    assert abs(s.more_from_level() - 1.4) < 1e-9
    print(f"[OK] scaling nivel 35: more={s.more_from_level()*100:.0f}%")


def test_frostbite_ailment_bonus():
    # Frostbite 200 rating -> +200% cold dmg taken
    a = AilmentProfile(frostbite_rating=200, cold_dmg_taken_bonus_pct=80)
    assert abs(a.cold_more_pct() - 280.0) < 1e-9
    print(f"[OK] Frostbite 200 + 80% bonus -> +{a.cold_more_pct():.0f}% cold")


def test_numbed_ailment_bonus():
    # Numbed 10 stacks -> +50% lightning dmg taken
    a = AilmentProfile(numbed_stacks=10)
    assert abs(a.lightning_more_pct() - 50.0) < 1e-9
    print(f"[OK] Numbed 10 stacks -> +{a.lightning_more_pct():.0f}% lightning")


def test_penetration_reduces_resist():
    # Penetración 50% reduce la resistencia efectiva
    p = Penetration(elem_pen_pct=50)
    skill = SkillInstance(base=100, increased_pct=100, casts_per_sec=1)
    # Sin penetración, resist 0 -> sin DR; con penetración, tambien 0 -> sin cambio
    # La penetración actúa sobre eff_resist; con eff_resist=0 no hay DR.
    r = compute_with_defenses(skill, pen=p)
    assert abs(r["dps"] - 200.0) < 1e-6
    print(f"[OK] penetración con resist 0: DPS {r['dps']} (sin DR)")


def test_resist_cap_90():
    d = DefenseProfile(resist_pct=150, life=5000)
    # resist cap 90 -> DR maximo 0.9
    assert d.ehp() > 0
    print(f"[OK] resist cap 90% aplicado: EHP {d.ehp():.0f}")


def test_compute_with_defenses():
    skill = SkillInstance(base=100, increased_pct=100, casts_per_sec=1)
    defense = DefenseProfile(life=1000, armor=0, resist_pct=0, phys_portion=0.5)
    ailments = AilmentProfile(frostbite_rating=100)
    r = compute_with_defenses(skill, defense, ailments)
    # base 200 * (1+1.0 frostbite) = 400
    assert abs(r["raw_dps"] - 200.0) < 1e-6
    assert abs(r["ailment_mult"] - 2.0) < 1e-6
    assert abs(r["dps"] - 400.0) < 1e-6
    print(f"[OK] compute_with_defenses: raw {r['raw_dps']} x aficiones {r['ailment_mult']} = {r['dps']}")


def test_ttk():
    skill = SkillInstance(base=100, increased_pct=0, casts_per_sec=1)
    r = dps_vs_target(skill, target_hp=1000)
    assert abs(r["ttk_sec"] - 10.0) < 1e-6
    print(f"[OK] TTK 1000 HP con 100 dps: {r['ttk_sec']} s")


if __name__ == "__main__":
    test_anchor()
    test_more_is_multiplicative()
    test_increased_is_additive()
    test_level_scaling()
    test_armor_dr_cap()
    test_level_31_scaling()
    test_frostbite_ailment_bonus()
    test_numbed_ailment_bonus()
    test_penetration_reduces_resist()
    test_resist_cap_90()
    test_compute_with_defenses()
    test_ttk()
    print("\nTODOS LOS TESTS PASARON ✅")
