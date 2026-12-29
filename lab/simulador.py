"""
Simulador teórico del laboratorio.

Uso:
    python lab/simulador.py --build lab/builds_ejemplo.json
    python lab/simulador.py --build lab/builds_ejemplo.json --montecarlo --n 10000
    python lab/simulador.py --sensitivity lab/builds_ejemplo.json
    python lab/simulador.py --demo        # corre el ejemplo ancla

El build JSON debe tener una sección "skill" compatible con SkillInstance.
"""
import argparse
import json
import os
import random
import sys

sys.path.insert(0, os.path.dirname(__file__))
from damage_engine import SkillInstance, DefenseProfile, compute  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(__file__))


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


def montecarlo(skill: SkillInstance, n: int = 10000, seed: int = 42):
    rng = random.Random(seed)
    samples = []
    for _ in range(n):
        # varianza de crit y de rolls de affix (+/-5%)
        crit = rng.random() < skill.crit_chance
        roll = rng.uniform(0.95, 1.05)
        pre = skill.per_cast() * roll
        dmg = pre * (skill.crit_mult_pct / 100.0 if crit else 1.0)
        samples.append(dmg * skill.casts_per_sec)
    samples.sort()
    p10 = samples[int(0.10 * n)]
    p90 = samples[int(0.90 * n)]
    mean = sum(samples) / n
    return {"n": n, "mean_dps": round(mean, 1), "p10": round(p10, 1), "p90": round(p90, 1),
            "varianza_p10_p90": round((p90 - p10) / mean * 100, 1)}


def sensitivity(skill: SkillInstance):
    base_dps = skill.dps()
    out = {"base_dps": round(base_dps, 1), "deltas": {}}
    # +10% more (un bucket nuevo)
    s1 = SkillInstance(**{**vars(skill), "more_pct": skill.more_pct + [10]})
    # +10% increased
    s2 = SkillInstance(**{**vars(skill), "increased_pct": skill.increased_pct + 10})
    out["deltas"]["plus_10_more"] = round((s1.dps() / base_dps - 1) * 100, 2)
    out["deltas"]["plus_10_increased"] = round((s2.dps() / base_dps - 1) * 100, 2)
    return out


def main():
    ap = argparse.ArgumentParser(description="Simulador teórico TLI")
    ap.add_argument("--build", help="ruta a builds JSON")
    ap.add_argument("--montecarlo", action="store_true")
    ap.add_argument("--n", type=int, default=10000)
    ap.add_argument("--sensitivity", action="store_true")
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
        print(f"\n=== {b.get('id', '?')} ({b.get('hero','')} / {b.get('trait','')}) ===")
        print("  DPS puntual:", compute(skill))
        if args.montecarlo:
            print("  Monte Carlo:", montecarlo(skill, args.n))
        if args.sensitivity:
            print("  Sensibilidad:", sensitivity(skill))
        if "defense" in b:
            d = DefenseProfile(**b["defense"])
            print(f"  EHP: {d.ehp():.0f} (armor DR {d.armor_dr():.3f})")


if __name__ == "__main__":
    main()
