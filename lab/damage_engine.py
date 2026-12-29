"""
Motor de cálculo de daño de Torchlight: Infinite.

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

El ejemplo ancla (Ice Lances Lv8) debe dar ~1263 DPS (126.5 × 3 × 1.3 × 1.28 × 2).
"""

from __future__ import annotations
from dataclasses import dataclass, field, asdict
from typing import List, Optional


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

    def armor_dr(self) -> float:
        dr = self.armor / (self.armor * 0.9 + 30000.0)
        return min(dr, 0.80)

    def ehp(self) -> float:
        if self.life <= 0:
            return 0.0
        armor_dr = self.armor_dr()
        # no-físico solo recibe 60% del DR de armadura
        phys_dr = armor_dr
        nonphys_dr = armor_dr * 0.60
        # mitigación combinada ponderada por porción física/no-física
        eff_dr = self.phys_portion * phys_dr + (1 - self.phys_portion) * nonphys_dr
        resist = min(self.resist_pct, 90.0) / 100.0
        total_mit = 1.0 - (1.0 - eff_dr) * (1.0 - resist)
        return self.life / (1.0 - total_mit) if total_mit < 1 else float("inf")


def compute(skill: SkillInstance) -> dict:
    return {
        "base_total": round(skill.base_total(), 3),
        "per_cast": round(skill.per_cast(), 3),
        "expected_per_cast": round(skill.expected_per_cast(), 3),
        "dps": round(skill.dps(), 3),
    }


if __name__ == "__main__":
    # Ejemplo ancla
    ice = SkillInstance(
        base=100, added=26.5, effectiveness=1.0, skill_type="spell",
        increased_pct=200, more_pct=[30, 28], casts_per_sec=2,
    )
    print("Ice Lances Lv8 ->", compute(ice))
