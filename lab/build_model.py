"""
Modelo de builds basado en modificadores — arquitectura inspirada en TLI-Dummy-Lab.

Un build se compone de:
  - hero: héroe + level
  - skill: skill principal con daño base, attackRate, crit (opcional: resuelve de refdata)
  - enemy: nivel del enemigo
  - conditions: condiciones activas/inactivas (ej. enemyBurning)
  - modifiers: lista de {source, stat, type, value, condition}

La fórmula es la canónica (coincide con TLI-Dummy-Lab engine.js y nuestro damage_engine):
  nonCritHit = (baseAverage + addedDamage) * (1 + increased/100) * Π(1 + more/100)
  critFactor = 1 + (critChance/100) * (critMult/100 - 1)
  DPS = averageHit * attackRate

Los tipos de modificador: base, flat, increased, more. Las condiciones gatean los
modificadores (solo se aplican si la condición está activa).

Uso:
    from build_model import Build, load_refdata
    b = Build.from_skill("Frost Spike", modifiers=[...])
    print(b.calculate())
"""
from __future__ import annotations
import json
import os
import re
from dataclasses import dataclass, field
from typing import List, Dict, Optional, Any

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REFDATA_DIR = os.path.join(ROOT, "data", "refdata_tli_dummy_lab")


def _load_json(name: str) -> Any:
    path = os.path.join(REFDATA_DIR, name)
    if not os.path.exists(path):
        return None
    with open(path) as f:
        return json.load(f)


@dataclass
class Modifier:
    source: str
    stat: str            # damage, attackRate, critChance, critMultiplier, life, armor, ...
    type: str            # base, flat, increased, more
    value: float
    condition: Optional[str] = None


@dataclass
class Build:
    schemaVersion: int = 1
    gameVersion: str = "ss14-tartarus"
    name: str = "Untitled"
    hero: Dict[str, Any] = field(default_factory=lambda: {"id": "training-hero", "name": "Training Hero", "level": 80})
    skill: Dict[str, Any] = field(default_factory=dict)
    enemy: Dict[str, Any] = field(default_factory=lambda: {"level": 80})
    conditions: Dict[str, Dict[str, Any]] = field(default_factory=dict)
    modifiers: List[Modifier] = field(default_factory=list)

    @classmethod
    def from_skill(cls, skill_name: str, name: str = "Untitled", level: int = 20, **kw) -> "Build":
        """Crea un build resolviendo el skill de la refdata (daño base, attackRate, crit)."""
        skill = resolve_skill(skill_name, level=level)
        if skill is None:
            raise ValueError(f"Skill no encontrado en refdata: {skill_name}")
        b = cls(name=name, skill=skill, **kw)
        return b

    def add(self, source: str, stat: str, type: str, value: float, condition: Optional[str] = None):
        self.modifiers.append(Modifier(source, stat, type, float(value), condition))
        return self

    # --- cálculo ---
    def _mods_for(self, stat: str) -> List[Modifier]:
        out = []
        for m in self.modifiers:
            if m.stat != stat:
                continue
            if m.condition and not self.conditions.get(m.condition, {}).get("enabled", True):
                continue
            out.append(m)
        return out

    @staticmethod
    def _sum(mods: List[Modifier], type: str) -> float:
        return sum(m.value for m in mods if m.type == type)

    @staticmethod
    def _more_mult(mods: List[Modifier]) -> float:
        r = 1.0
        for m in mods:
            if m.type == "more":
                r *= (1.0 + m.value / 100.0)
        return r

    def _stat(self, stat: str, intrinsic_base: float = 0.0) -> float:
        mods = self._mods_for(stat)
        base = intrinsic_base + self._sum(mods, "base") + self._sum(mods, "flat")
        increased = self._sum(mods, "increased")
        more = self._more_mult(mods)
        return round(base * (1 + increased / 100.0) * more, 2)

    def calculate(self) -> dict:
        dmg = self._mods_for("damage")
        s = self.skill
        # base damage: min/max del skill (refdata) o explicito
        bd = s.get("baseDamage", {"min": 0, "max": 0})
        base_average = (bd["min"] + bd["max"]) / 2.0
        added = self._sum(dmg, "flat")
        increased = self._sum(dmg, "increased")
        more_mult = self._more_mult(dmg)
        non_crit = (base_average + added) * (1 + increased / 100.0) * more_mult

        attack_rate = self._stat("attackRate", s.get("baseAttackRate", 1.0))
        crit_chance = min(100.0, self._stat("critChance", s.get("baseCritChance", 5.0)))
        crit_mult = self._stat("critMultiplier", s.get("baseCritMultiplier", 150.0))
        crit_factor = 1 + (crit_chance / 100.0) * (crit_mult / 100.0 - 1)
        avg_hit = non_crit * crit_factor
        dps = avg_hit * attack_rate

        return {
            "offense": {
                "baseAverage": round(base_average, 2),
                "addedDamage": round(added, 2),
                "increasedDamage": round(increased, 2),
                "moreMultiplier": round(more_mult, 4),
                "nonCritHit": round(non_crit, 2),
                "critChance": round(crit_chance, 2),
                "critMultiplier": round(crit_mult, 2),
                "critFactor": round(crit_factor, 4),
                "averageHit": round(avg_hit, 2),
                "attackRate": round(attack_rate, 3),
                "dps": round(dps, 2),
            },
            "defense": {
                "life": self._stat("life"),
                "armor": self._stat("armor"),
            },
            "trace": [
                {"label": "Average base damage", "formula": f"({bd['min']} + {bd['max']}) ÷ 2", "value": round(base_average, 2)},
                {"label": "After added damage", "formula": f"{round(base_average,2)} + {round(added,2)}", "value": round(base_average + added, 2)},
                {"label": "After increased damage", "formula": f"× (1 + {round(increased)}%)", "value": round((base_average + added) * (1 + increased / 100.0), 2)},
                {"label": "After more multipliers", "formula": f"× {round(more_mult,4)}", "value": round(non_crit, 2)},
                {"label": "Average hit with crits", "formula": f"× {round(crit_factor,4)} crit factor", "value": round(avg_hit, 2)},
                {"label": "Full DPS", "formula": f"× {round(attack_rate,3)} attacks per second", "value": round(dps, 2)},
            ],
        }


# ---------------------------------------------------------------------------
# Refdata: resolución de skills (daño base, effectiveness, cast speed)
# ---------------------------------------------------------------------------
_REFDATA_CACHE: Dict[str, Any] = {}


def load_refdata() -> Dict[str, Any]:
    if not _REFDATA_CACHE:
        _REFDATA_CACHE["skills"] = _load_json("skills_full.json") or {}
        _REFDATA_CACHE["talents"] = _load_json("talents.json") or {}
        _REFDATA_CACHE["supports"] = _load_json("supports.json") or {}
        _REFDATA_CACHE["pactspirits"] = _load_json("pactspirits.json") or {}
        _REFDATA_CACHE["defaults"] = _load_json("defaults.json") or {}
    return _REFDATA_CACHE


def _skills_index() -> Dict[str, dict]:
    d = load_refdata().get("skills", {})
    return {s["name"]: s for s in d.get("skills", [])} if d else {}


def _hit_damage_index() -> Dict[str, dict]:
    d = _load_json("skill_hit_damage.json")
    return d.get("skills", {}) if d else {}


def _flat_base_damage(skill_name: str, level: int = 20) -> Optional[Dict[str, Any]]:
    """Daño base flat del skill (para spells) del juego, nivel por nivel (skill-hit-damage)."""
    idx = _hit_damage_index()
    s = idx.get(skill_name)
    if not s or not s.get("groups"):
        return None
    for g in s["groups"]:
        lvl = str(level)
        if lvl in (g.get("levels") or {}):
            entries = g["levels"][lvl].get("entries", [])
            if entries:
                types = [e.get("type") for e in entries]
                mins = [e.get("min", 0) for e in entries]
                maxs = [e.get("max", 0) for e in entries]
                return {"min": sum(mins), "max": sum(maxs), "types": types}
    return None


def resolve_skill(name: str, level: int = 20) -> Optional[dict]:
    """Resuelve un skill de la refdata a un dict con baseDamage/baseAttackRate/baseCrit.

    Para spells: baseDamage = daño base flat del juego (skill-hit-damage, nivel dado).
    Para attacks: baseDamage = 0 (el daño viene del arma, modelado como addedDamage),
    pero se expone la effectiveness (% WAPD) del progression.
    """
    idx = _skills_index()
    s = idx.get(name)
    if not s:
        return None
    prog = s.get("progression") or {}
    timing = s.get("timing") or {}
    eff = prog.get("effectiveness of added damage")
    tags = s.get("tags", [])
    is_attack = "Attack" in tags
    # Daño base flat (spells) del juego
    flat = _flat_base_damage(name, level) if not is_attack else None
    base_damage = flat or {"min": 0, "max": 0}
    use_time = timing.get("useTime", 1.0) or 1.0
    speed_type = timing.get("speedType", "cast-speed")
    base_attack_rate = 1.0 / use_time if use_time > 0 else 1.0
    return {
        "name": s["name"],
        "role": s.get("role", "main"),
        "tags": tags,
        "icon": s.get("icon", ""),
        "baseDamage": base_damage,
        "baseAttackRate": base_attack_rate,
        "baseCritChance": 0.0,
        "baseCritMultiplier": 150.0,
        "effectiveness": eff,
        "manaCost": timing.get("manaCost", 0),
        "speedType": speed_type,
        "range": timing.get("range", 0),
        "isAttack": is_attack,
        "level": level,
    }


def search_skills(query: str) -> List[dict]:
    """Busqueda de skills por nombre o tag."""
    q = query.lower()
    idx = _skills_index()
    out = []
    for name, s in idx.items():
        if q in name.lower() or any(q in t.lower() for t in s.get("tags", [])):
            out.append({"name": name, "role": s.get("role"), "tags": s.get("tags", [])})
    return out[:30]


def get_talent_tree(name: str) -> Optional[dict]:
    trees = load_refdata().get("talents", {}).get("trees", {})
    return trees.get(name)


def get_support(name: str) -> Optional[dict]:
    sups = load_refdata().get("supports", {}).get("supports", [])
    for s in sups:
        if s.get("name") == name:
            return s
    return None


def get_pactspirit(name: str) -> Optional[dict]:
    pacts = load_refdata().get("pactspirits", {}).get("pactspirits", [])
    for p in pacts:
        if p.get("name") == name:
            return p
    return None


if __name__ == "__main__":
    # demo 1: spell con daño base real (Ice Lances Lv20)
    b = Build.from_skill("Ice Lances", name="Ice Lances demo", level=20)
    b.add("Weapon", "damage", "increased", 400)
    b.add("Talent", "damage", "increased", 300)
    b.add("Support", "damage", "more", 50)
    b.add("Talent", "attackRate", "increased", 20)
    b.add("Talent", "critChance", "flat", 10)
    b.add("Talent", "critMultiplier", "flat", 30)
    b.add("Armor", "armor", "flat", 700)
    b.add("Chest", "life", "flat", 250)
    res = b.calculate()
    print("=== Ice Lances Lv20 (spell, base real del juego) ===")
    print(json.dumps(res["offense"], indent=2, ensure_ascii=False))
    print("Life:", res["defense"]["life"])

    # demo 2: attack (daño base 0, via arma)
    b2 = Build.from_skill("Frost Spike", name="Frost Spike demo", level=20)
    b2.add("Weapon", "damage", "flat", 500)
    b2.add("Weapon", "damage", "increased", 400)
    b2.add("Support", "damage", "more", 50)
    b2.add("Talent", "attackRate", "increased", 20)
    print("\n=== Frost Spike Lv20 (attack, WAPD via arma) ===")
    print(json.dumps(b2.calculate()["offense"], indent=2, ensure_ascii=False))
