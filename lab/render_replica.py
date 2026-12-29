"""
Renderizador de guías de REPLICA COMPLETA.

Genera un markdown por build con absolutamente toda la información para
replicarlo en el juego: talentos (con puntos y nodos), skills activos,
soportes con niveles, gear con crafteo/affixes/corrosion, pactspirits,
followers, memories, insignias, prisms, curses.

Uso:
    python lab/render_replica.py
    python lab/render_replica.py --out data/replicas
"""
import argparse
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def fmt_pct(x):
    return f"{x:+.0f}%" if x >= 0 else f"{x:.0f}%"


def render_skill(skill):
    return f"""## Skill principal
| Parámetro | Valor |
|---|---|
| Daño base | {skill.get('base','-')} |
| Added / flat | {skill.get('added','-')} |
| Effectiveness | {skill.get('effectiveness','-')}x |
| Tipo | {skill.get('skill_type','-')} |
| Increased | {skill.get('increased_pct','-')}% (aditivo) |
| More | {', '.join(str(m) for m in skill.get('more_pct', []))}% (multiplicativo) |
| Crit chance | {skill.get('crit_chance','-')}% |
| Crit damage | {skill.get('crit_mult_pct','-')}% |
| Casts/s | {skill.get('casts_per_sec','-')} |
| Nivel | {skill.get('level','-')} |
"""


def render_talentos(t):
    arboles = "\n".join(
        f"- **{a['nombre']}** — {a['puntos']} pts · nodos clave: {', '.join(a.get('nodos_clave', []))}"
        for a in t["arboles"]
    )
    nodos = "\n".join(f"- **{n}**: {d}" for n, d in t.get("nodos_especiales", {}).items())
    rama = f"- **Rama trait:** {t['rama_trait']}\n" if t.get("rama_trait") else ""
    return f"""## Talentos
**Puntos totales: {t['puntos_total']}**

{arboles}

{rama}
**Nodos especiales:**
{nodos}
"""


def render_gear(items):
    rows = []
    for g in items:
        row = f"| {g['slot']} | {g['item']} | {g.get('rarity','-')} | {g.get('desc','')} |"
        aff = ", ".join(g.get("affixes", [])) or "—"
        row += f" {aff} |"
        craft = g.get("crafteo", "")
        if craft:
            row += f" {craft} |"
        else:
            row += " — |"
        cor = g.get("corrosion", "")
        row += f" {cor if cor else '—'} |"
        rows.append(row)
    header = "| Slot | Item | Rarity | Descripción | Affixes | Crafteo | Corrección |\n|---|---|---|---|---|---|---|"
    return f"""## Gear (equipo)
{header}
{chr(10).join(rows)}
"""


def render_list(title, items, desc_key="desc", level_key="nivel"):
    if not items:
        return ""
    rows = []
    for it in items:
        if isinstance(it, str):
            rows.append(f"- {it}")
            continue
        lvl = it.get(level_key, "")
        name = it.get("nombre", it.get("especie", "?"))
        rows.append(f"- {name}" + (f" (nivel {lvl})" if lvl else "") + f": {it.get(desc_key,'')}")
    return f"## {title}\n" + chr(10).join(rows) + "\n"


def render_build(b):
    r = b.get("replica", {})
    est = b.get("estimacion", {})
    dps = f"{est.get('dps','-'):,}" if isinstance(est.get("dps"), (int, float)) else est.get("dps","-")
    ehp = f"{est.get('ehp','-'):,}" if isinstance(est.get("ehp"), (int, float)) else est.get("ehp","-")
    parts = [
        f"# {b['id']} — {b.get('hero','')} / {b.get('trait','')}",
        f"**Nivel:** {b.get('tier','')}  ·  **Fase:** {', '.join(b.get('stage', []))}",
        f"**Skill clave:** {b.get('key_skill','')}",
        "",
        f"> **Estimación (motor lab):** DPS **{dps}** · EHP **{ehp}** · confianza {est.get('confianza','-')}",
    ]
    if b.get("afectado_dic2026"):
        parts.append("> ⚠️ **Nerf dic-2026:** ver notas de fiabilidad.")
    if b.get("notas"):
        parts.append(f"> **Notas:** {b['notas']}")
    parts.append(f"> **Fuentes:** {', '.join(b.get('fuentes', []))}")
    parts.append("")
    parts.append(render_skill(b["skill"]))
    # defense
    d = b.get("defense", {})
    parts.append(f"""## Defenses (replica objetivo)
- Vida: {d.get('life','-')} · Armadura: {d.get('armor','-')} · Resistencia: {d.get('resist_pct','-')}% · Fisico: {d.get('phys_portion','-')}
- Evasión: {d.get('evasion','-')} · Bloqueo: {d.get('block','-')}
""")
    a = b.get("ailments", {})
    pen = b.get("penetration", {})
    parts.append(f"""## Aficiones & Penetración
- Frostbite: {a.get('frostbite_rating','-')} rating → +{a.get('frostbite_rating',0)}% + {a.get('cold_dmg_taken_bonus_pct',0)}% = **+{a.get('frostbite_rating',0)+a.get('cold_dmg_taken_bonus_pct',0)}% cold dmg taken**
- Numbed: {a.get('numbed_stacks','-')} stacks → +{a.get('numbed_stacks',0)*5}% lightning dmg taken
- Penetración elemental: {pen.get('elem_pen_pct','-')}% · erosión: {pen.get('erosion_pen_pct','-')}%
""")
    parts.append(render_talentos(r["talentos"]))
    parts.append(render_list("Skills activos", r.get("active_skills", [])))
    parts.append(render_list("Soportes (con nivel)", r.get("support_skills", [])))
    parts.append(render_list("Skills utilidad", r.get("skills_utilidad", [])))
    parts.append(render_list("Pactspirits (mascotas)", r.get("pactspirits", []), desc_key="desc"))
    parts.append(render_gear(r.get("gear", [])))
    parts.append(render_list("Divinity Slates", [{'nombre': x['mod'], 'desc': 'prioridad: '+x.get('prioridad','')} for x in r.get("divinity_slates", [])]))
    parts.append(render_list("Followers", r.get("followers", []), desc_key="desc", level_key="skill"))
    parts.append(render_list("Hero Memories", r.get("hero_memories", [])))
    parts.append(render_list("Insignias", r.get("insignias", [])))
    parts.append(render_list("Prisms", r.get("prisms", [])))
    parts.append(render_list("Curses", r.get("curses", [])))
    return "\n".join(parts)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", default=os.path.join(ROOT, "data", "builds_replica.json"))
    ap.add_argument("--out", default=os.path.join(ROOT, "data", "replicas"))
    args = ap.parse_args()
    d = json.load(open(args.data))
    os.makedirs(args.out, exist_ok=True)
    for b in d["builds"]:
        md = render_build(b)
        out = os.path.join(args.out, f"{b['id']}.md")
        open(out, "w").write(md)
        print("render", out, len(md), "caracteres")


if __name__ == "__main__":
    main()
