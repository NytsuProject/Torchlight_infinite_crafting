"""
Simulador teórico del laboratorio — versión ampliada (fidelidad).

Uso:
    python lab/simulador.py --build lab/builds_ejemplo.json
    python lab/simulador.py --build lab/builds_ejemplo.json --montecarlo --n 10000
    python lab/simulador.py --build lab/builds_ejemplo.json --sensitivity
    python lab/simulador.py --demo        # ejemplo ancla

Modela, además del daño base, las aficiones (Frostbite/Numbed), penetración,
resistencias del enemigo y defensas del jugador (EHP). Monte Carlo modela la
varianza de crit, rolls de affix y stacks de aficiones.
"""
import argparse
import json
import os
import random
import sys

sys.path.insert(0, os.path.dirname(__file__))
from damage_engine import (  # noqa: E402
    SkillInstance, DefenseProfile, AilmentProfile, Penetration,
    compute, compute_with_defenses, dps_vs_target,
)

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def build_to_skill(build: dict) -> SkillInstance:
    s = build.get("skill", {})
    return SkillInstance(
        base=float(s.get("base", 0)),
        added=float(s.get("added", 0)),
        effectiveness=float(s.get("effectiveness", 1.0)),
        skill_type=s.get("skill_type", "spell"),
        increased_pct=float(s.get("increased_pct", 0)),
        more_pct=[float(x) for x in s.get("more_pct", [])],
        gain_pct=float(s.get("gain_pct", 0)),
        crit_chance=float(s.get("crit_chance", 0)),
        crit_mult_pct=float(s.get("crit_mult_pct", 200)),
        casts_per_sec=float(s.get("casts_per_sec", 1)),
        level=int(s.get("level", 20)),
    )


def build_profiles(build: dict):
    defense = None
    ailments = None
    pen = None
    if "defense" in build:
        defense = DefenseProfile(**build["defense"])
    if "ailments" in build:
        ailments = AilmentProfile(**build["ailments"])
    if "penetration" in build:
        pen = Penetration(**build["penetration"])
    return defense, ailments, pen


def montecarlo(skill: SkillInstance, ailments: AilmentProfile | None = None,
               n: int = 10000, seed: int = 42):
    """Monte Carlo: varianza de crit, rolls de affix (+/-5%) y stacks de aficiones."""
    rng = random.Random(seed)
    samples = []
    # stacks de aficiones varían entre 0 y max
    fb_max = ailments.frostbite_rating if ailments else 0
    nb_max = ailments.numbed_stacks if ailments else 0
    for _ in range(n):
        crit = rng.random() < skill.crit_chance
        roll = rng.uniform(0.95, 1.05)
        pre = skill.per_cast() * roll
        dmg = pre * (skill.crit_mult_pct / 100.0 if crit else 1.0)
        # aficiones variables
        fb = rng.uniform(0, fb_max) if fb_max else 0
        nb = rng.uniform(0, nb_max) if nb_max else 0
        ail_mult = 1.0 + (fb + nb * 5.0) / 100.0
        samples.append(dmg * skill.casts_per_sec * ail_mult)
    samples.sort()
    p10 = samples[int(0.10 * n)]
    p90 = samples[int(0.90 * n)]
    mean = sum(samples) / n
    return {"n": n, "mean_dps": round(mean, 1), "p10": round(p10, 1), "p90": round(p90, 1),
            "varianza_p10_p90": round((p90 - p10) / mean * 100, 1)}


def sensitivity(skill: SkillInstance):
    """Contribución por estadística: cómo cambia el DPS ante +10% de cada fuente."""
    base_dps = skill.dps()
    out = {"base_dps": round(base_dps, 1), "deltas": {}}
    # +10% more (un bucket nuevo, multiplicativo)
    s1 = SkillInstance(**{**vars(skill), "more_pct": skill.more_pct + [10]})
    out["deltas"]["plus_10_more"] = round((s1.dps() / base_dps - 1) * 100, 2)
    # +10% increased (aditivo)
    s2 = SkillInstance(**{**vars(skill), "increased_pct": skill.increased_pct + 10})
    out["deltas"]["plus_10_increased"] = round((s2.dps() / base_dps - 1) * 100, 2)
    # +10% effectiveness (escala el base)
    s3 = SkillInstance(**{**vars(skill), "effectiveness": skill.effectiveness * 1.1})
    out["deltas"]["plus_10_effectiveness"] = round((s3.dps() / base_dps - 1) * 100, 2)
    # +1 crit chance
    s4 = SkillInstance(**{**vars(skill), "crit_chance": min(1.0, skill.crit_chance + 0.1)})
    out["deltas"]["plus_10_crit_chance"] = round((s4.dps() / base_dps - 1) * 100, 2)
    # +10% cast speed
    s5 = SkillInstance(**{**vars(skill), "casts_per_sec": skill.casts_per_sec * 1.1})
    out["deltas"]["plus_10_cast_speed"] = round((s5.dps() / base_dps - 1) * 100, 2)
    # +10% crit damage
    s6 = SkillInstance(**{**vars(skill), "crit_mult_pct": skill.crit_mult_pct + 10})
    out["deltas"]["plus_10_crit_dmg"] = round((s6.dps() / base_dps - 1) * 100, 2)
    return out


def main():
    ap = argparse.ArgumentParser(description="Simulador teórico TLI (ampliado)")
    ap.add_argument("--build", help="ruta a builds JSON")
    ap.add_argument("--montecarlo", action="store_true")
    ap.add_argument("--n", type=int, default=10000)
    ap.add_argument("--sensitivity", action="store_true")
    ap.add_argument("--target-hp", type=float, default=0, help="HP del enemigo para TTK")
    ap.add_argument("--demo", action="store_true")
    args = ap.parse_args()

    if args.demo or not args.build:
        a = json.load(open(os.path.join(ROOT, "data", "formula_dano.json")))["ejemplo_ancla"]
        skill = SkillInstance(base=a["base"], added=a["added"], effectiveness=a.get("effectiveness", 1.0),
                              skill_type=a.get("skill_type", "spell"), increased_pct=a["increased_pct"],
                              more_pct=list(a["more_pct"]), casts_per_sec=a["casts_per_sec"])
        print("Demo Ice Lances Lv8:", compute(skill))
        return

    data = json.load(open(args.build))
    builds = data if isinstance(data, list) else data.get("builds", [data])
    for b in builds:
        skill = build_to_skill(b)
        defense, ailments, pen = build_profiles(b)
        print(f"\n=== {b.get('id', '?')} ({b.get('hero','')} / {b.get('trait','')}) ===")
        print("  DPS base:", compute(skill))
        if defense or ailments or pen:
            full = compute_with_defenses(skill, defense, ailments, pen)
            print(f"  DPS neto (aficiones+pen+defensas): {full['dps']:,.1f}")
            if defense:
                print(f"  EHP: {full['ehp']:,.0f}  (armor DR {defense.armor_dr():.3f})")
            if ailments:
                print(f"  Aficiones: Frostbite {ailments.frostbite_rating:.0f} rating -> +{ailments.cold_more_pct():.0f}% cold; "
                      f"Numbed {ailments.numbed_stacks:.0f} stacks -> +{ailments.lightning_more_pct():.0f}% lightning")
            if pen:
                print(f"  Penetración: elem {pen.elem_pen_pct:.0f}% / erosion {pen.erosion_pen_pct:.0f}%")
        if args.montecarlo:
            print("  Monte Carlo:", montecarlo(skill, ailments, args.n))
        if args.sensitivity:
            print("  Sensibilidad (%Δ DPS):", sensitivity(skill))
        if args.target_hp > 0:
            r = dps_vs_target(skill, args.target_hp, defense, ailments, pen)
            print(f"  TTK vs {args.target_hp:,.0f} HP: {r['ttk_sec']:.2f} s  (DPS neto {r['dps']:,.0f})")


if __name__ == "__main__":
    main()
