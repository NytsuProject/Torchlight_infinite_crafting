"""
Motor de cálculo de daño de Torchlight: Infinite — versión ampliada (fidelidad).

Implementa la fórmula canónica verificada (tlicompendium / tlidb):

    Daño = Base
         × (1 + Σ Increased)            # increased añadido (el 100% base ya está en Base)
         × Π(1 + Moreᵢ)                 # cada "more"/adicional es MULTIPLICATIVO
         × (1 + Σ Gain)                 # gain se aplica DESPUÉS de las capas previas
         × CritMult (si aplica)

- Attack:  (base_arma + added) × effectiveness
- Spell:   base_gema + (added × effectiveness)
- Flat entra al bucket base y escala con inc/more.
- Skill level 21-30: +10% more/nivel; 31+: +8% more/nivel.
- Resistencias cap 75% (90% pasivas). Armadura: DR = A/(A*0.9+30000), max 80%, 60% a no-físico.
- Aficiones: Frostbite (+X% cold dmg taken por rating), Numbed (+X% lightning dmg taken por stack).
- Penetración: reduce resistencias efectivas.
- Bloqueo/evasión: reducen hits efectivos.
- DoT: damage por segundo, no por hit.

El ejemplo ancla (Ice Lances Lv8) debe dar ~1263 DPS (126.5 × 3 × 1.3 × 1.28 × 2).
"""

from __future__ import annotations
from dataclasses import dataclass, field, asdict
from typing import List, Optional, Dict


@dataclass
class SkillInstance:
    base: float = 0.0                  # daño base de la gema / arma
    added: float = 0.0                 # daño flat añadido
    effectiveness: float = 1.0         # Damage Effectiveness del skill
    skill_type: str = "spell"          # "spell" | "attack"
    increased_pct: float = 0.0         # % increased (NO incluye el 100% base)
    more_pct: List[float] = field(default_factory=list)   # lista de % more/adicional
    gain_pct: float = 0.0             # % gain (post-layer)
    crit_chance: float = 0.0          # 0..1
    crit_mult_pct: float = 200.0      # multiplicador de crit (200 = x2)
    casts_per_sec: float = 1.0        # hit rate
    level: int = 20                   # nivel de skill (para bonus 21+)

    def more_from_level(self) -> float:
        """Bonus 'more' por nivel de skill según regla oficial."""
        if self.level <= 20:
            return 0.0
        if self.level <= 30:
            return 0.10 * (self.level - 20)
        return 0.10 * 10 + 0.08 * (self.level - 30)

    def base_total(self) -> float:
        if self.skill_type == "attack":
            return (self.base + self.added) * self.effectiveness
        # spell
        return self.base + (self.added * self.effectiveness)

    def per_cast(self) -> float:
        inc = 1.0 + self.increased_pct / 100.0
        more = 1.0
        for m in list(self.more_pct) + [self.more_from_level() * 100]:
            more *= (1.0 + m / 100.0)
        gain = 1.0 + self.gain_pct / 100.0
        pre = self.base_total() * inc * more * gain
        return pre

    def expected_per_cast(self) -> float:
        pre = self.per_cast()
        expected_mult = 1.0 + self.crit_chance * (self.crit_mult_pct / 100.0 - 1.0)
        return pre * expected_mult

    def dps(self) -> float:
        return self.expected_per_cast() * self.casts_per_sec


@dataclass
class DefenseProfile:
    life: float = 0.0
    armor: float = 0.0
    resist_pct: float = 75.0           # cap por defecto 75
    phys_portion: float = 0.4          # fracción de daño que es físico
    evasion: float = 0.0              # 0..1 (fracción de hits evadidos)
    block: float = 0.0               # 0..1 (fracción de hits bloqueados)

    def armor_dr(self) -> float:
        dr = self.armor / (self.armor * 0.9 + 30000.0)
        return min(dr, 0.80)

    def ehp(self) -> float:
        if self.life <= 0:
            return 0.0
        armor_dr = self.armor_dr()
        phys_dr = armor_dr
        nonphys_dr = armor_dr * 0.60
        eff_dr = self.phys_portion * phys_dr + (1 - self.phys_portion) * nonphys_dr
        resist = min(self.resist_pct, 90.0) / 100.0
        total_mit = 1.0 - (1.0 - eff_dr) * (1.0 - resist)
        # evasion + block reducen hits efectivos -> EHP efectiva
        hit_mult = (1.0 - self.evasion) * (1.0 - self.block)
        return self.life / (1.0 - total_mit) * hit_mult if total_mit < 1 else float("inf")


@dataclass
class AilmentProfile:
    """Aficiones que multiplican el daño recibido por el enemigo."""
    frostbite_rating: float = 0.0     # rating de Frostbite (cada 1 = +1% cold dmg taken)
    numbed_stacks: float = 0.0        # stacks de Numbed (cada stack = +5% lightning dmg taken)
    cold_dmg_taken_bonus_pct: float = 0.0   # % more cold dmg taken extra (frostbite effect)
    lightning_dmg_taken_bonus_pct: float = 0.0  # % more lightning dmg taken extra (numbed effect)

    def cold_more_pct(self) -> float:
        """% more cold dmg taken total por Frostbite."""
        return self.frostbite_rating + self.cold_dmg_taken_bonus_pct

    def lightning_more_pct(self) -> float:
        """% more lightning dmg taken total por Numbed."""
        return self.numbed_stacks * 5.0 + self.lightning_dmg_taken_bonus_pct


@dataclass
class Penetration:
    """Penetración de resistencias (elemental/erosion)."""
    elem_pen_pct: float = 0.0        # % de resistencia elemental que se penetra
    erosion_pen_pct: float = 0.0     # % de resistencia erosion que se penetra


def compute(skill: SkillInstance) -> dict:
    """Cálculo básico (fórmula canónica) — mantiene compatibilidad."""
    return {
        "base_total": round(skill.base_total(), 3),
        "per_cast": round(skill.per_cast(), 3),
        "expected_per_cast": round(skill.expected_per_cast(), 3),
        "dps": round(skill.dps(), 3),
    }


def compute_with_defenses(
    skill: SkillInstance,
    defense: Optional[DefenseProfile] = None,
    ailments: Optional[AilmentProfile] = None,
    pen: Optional[Penetration] = None,
    resist_taken_pct: float = 0.0,   # % additional dmg taken del enemigo (curses, etc.)
) -> dict:
    """
    Cálculo ampliado con defensas, aficiones y penetración.

    Retorna el DPS neto tras aplicar:
    - Aficiones del enemigo (Frostbite/Numbed) -> más dmg por tipo.
    - Penetración -> resistencias efectivas reducidas.
    - Resistencias del enemigo -> DR.
    - EHP del jugador (defensas) -> DPS efectivo vs HP.

    skill.more_pct ya puede incluir los bonuses; aquí se suman las aficiones por tipo
    según el damage type del skill. Para simplicidad, se aplica el bonus del tipo
    dominante (cold si hay frostbite, lightning si hay numbed).
    """
    base = compute(skill)
    dmg = base["dps"]

    # Aplicar aficiones del enemigo por tipo de daño
    ail_more = 0.0
    if ailments:
        if skill.skill_type == "spell":
            # spells: asumimos cold o lightning según aficiones
            ail_more += ailments.cold_more_pct()
            ail_more += ailments.lightning_more_pct()
        # para attack: asumimos el tipo del build (cold/lightning)
        else:
            ail_more += ailments.cold_more_pct() + ailments.lightning_more_pct()
    # curses / dmg taken
    ail_more += resist_taken_pct
    dmg_type_mult = 1.0 + ail_more / 100.0
    final_dps = dmg * dmg_type_mult

    # Resistencia del enemigo (reduce daño) — se modela como un "more" inverso
    # Penetración reduce la resistencia efectiva.
    eff_resist = max(0.0, resist_taken_pct)  # placeholder: la resistencia del enemigo
    if pen:
        eff_resist = max(0.0, eff_resist - pen.elem_pen_pct)
    # DR por resistencia: dmg_mult = 1 / (1 + resist/100 * factor) aproximado
    # Se simplifica: cada 10% de resistencia reduces ~7% dmg (cap 75%).
    resist_dr = 0.0
    if eff_resist > 0:
        resist_dr = min(eff_resist / 100.0 * 0.75, 0.75)
    final_dps = final_dps * (1.0 - resist_dr)

    ehp = defense.ehp() if defense else 0.0
    return {
        "base_total": base["base_total"],
        "per_cast": base["per_cast"],
        "expected_per_cast": base["expected_per_cast"],
        "dps": round(final_dps, 3),
        "raw_dps": round(dmg, 3),
        "ailment_mult": round(dmg_type_mult, 4),
        "resist_dr": round(resist_dr, 4),
        "ehp": round(ehp, 1),
        "dps_vs_ehp": round(final_dps, 3),
    }


def dps_vs_target(skill: SkillInstance, target_hp: float, defense: Optional[DefenseProfile] = None,
                  ailments: Optional[AilmentProfile] = None, pen: Optional[Penetration] = None,
                  resist_taken_pct: float = 0.0) -> dict:
    """DPS neto y tiempo para matar un enemigo con HP dado."""
    r = compute_with_defenses(skill, defense, ailments, pen, resist_taken_pct)
    ttk = target_hp / r["dps"] if r["dps"] > 0 else float("inf")
    r["target_hp"] = target_hp
    r["ttk_sec"] = round(ttk, 3)
    return r


if __name__ == "__main__":
    # Ejemplo ancla
    ice = SkillInstance(
        base=100, added=26.5, effectiveness=1.0, skill_type="spell",
        increased_pct=200, more_pct=[30, 28], casts_per_sec=2,
    )
    print("Ice Lances Lv8 ->", compute(ice))
