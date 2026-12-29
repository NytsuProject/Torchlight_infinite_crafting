"""
CLI para CREAR builds con el modelo basado en modificadores (refdata del juego).

Uso:
    # Ver skill disponible y sus stats reales
    python lab/crear_build.py --lookup "Frost Spike"
    python lab/crear_build.py --search Frost

    # Crear un build desde un skill + modificadores
    python lab/crear_build.py --skill "Ice Lances" --level 20 \
        --mod "Weapon:damage:increased:400" --mod "Talent:damage:increased:300" \
        --mod "Support:damage:more:50" --mod "Talent:attackRate:increased:20" \
        --mod "Talent:critChance:flat:20" --mod "Talent:critMultiplier:flat:30"

    # Con condición (condicional)
    python lab/crear_build.py --skill "Ice Lances" --mod "S:damage:more:50:enemyBurning" \
        --cond enemyBurning=true

Modificador formato:  source:stat:type:value[:condition]
  stat: damage | attackRate | critChance | critMultiplier | life | armor
  type: base | flat | increased | more
"""
import argparse
import json
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from build_model import Build, resolve_skill, search_skills, load_refdata  # noqa: E402


def parse_mod(spec: str):
    """source:stat:type:value[:condition]"""
    parts = spec.split(":")
    if len(parts) < 4:
        raise ValueError(f"Mod mal formado (source:stat:type:value[:cond]): {spec}")
    source, stat, type, value = parts[0], parts[1], parts[2], float(parts[3])
    condition = parts[4] if len(parts) > 4 else None
    return source, stat, type, value, condition


def main():
    ap = argparse.ArgumentParser(description="Crear builds (modelo modificadores, refdata real)")
    ap.add_argument("--lookup", help="mostrar stats reales de un skill")
    ap.add_argument("--search", help="buscar skills por nombre/tag")
    ap.add_argument("--skill", help="skill principal del build")
    ap.add_argument("--level", type=int, default=20, help="nivel del skill (default 20)")
    ap.add_argument("--name", default="Build", help="nombre del build")
    ap.add_argument("--mod", action="append", default=[], help="modificador source:stat:type:value[:cond]")
    ap.add_argument("--cond", action="append", default=[], help="condición name=true|false")
    ap.add_argument("--out", help="ruta a JSON de salida")
    args = ap.parse_args()

    if args.search:
        for s in search_skills(args.search):
            print(f"  {s['name']}  ({s['role']})  {','.join(s['tags'][:4])}")
        return

    if args.lookup:
        s = resolve_skill(args.lookup, level=args.level)
        if not s:
            print(f"Skill no encontrado: {args.lookup}")
            return
        print(json.dumps(s, indent=2, ensure_ascii=False))
        return

    if not args.skill:
        ap.error("usar --skill, --lookup o --search")

    b = Build.from_skill(args.skill, name=args.name, level=args.level)
    for spec in args.mod:
        src, stat, typ, val, cond = parse_mod(spec)
        b.add(src, stat, typ, val, cond)
    for c in args.cond:
        k, _, v = c.partition("=")
        b.conditions[k] = {"enabled": v.lower() == "true", "label": k}

    res = b.calculate()
    print(f"\n=== {b.name} — {b.skill['name']} (Lv{b.skill['level']}) ===")
    print(f"  {b.skill['name']}: base {res['offense']['baseAverage']} | tags: {', '.join(b.skill['tags'][:5])}")
    for step in res["trace"]:
        print(f"    {step['label']}: {step['value']:,.1f}  ({step['formula']})")
    print(f"  → DPS: {res['offense']['dps']:,.0f}")
    print(f"  Life: {res['defense']['life']:,.0f} · Armor: {res['defense']['armor']:,.0f}")

    if args.out:
        out = {
            "schemaVersion": b.schemaVersion,
            "gameVersion": b.gameVersion,
            "name": b.name,
            "hero": b.hero,
            "skill": b.skill,
            "enemy": b.enemy,
            "conditions": b.conditions,
            "modifiers": [
                {"source": m.source, "stat": m.stat, "type": m.type, "value": m.value,
                 "condition": m.condition} for m in b.modifiers
            ],
            "result": res,
        }
        with open(args.out, "w") as f:
            json.dump(out, f, indent=2, ensure_ascii=False)
        print(f"\n[OK] Build guardado en {args.out}")


if __name__ == "__main__":
    main()
