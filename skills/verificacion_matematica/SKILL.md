---
name: verificacion_matematica
description: Validar que los modificadores de un build sean coherentes con la fórmula de daño de Torchlight: Infinite y no dupliquen buckets (inc vs more vs gain), usando lab/damage_engine.py.
---

# Skill: Verificación matemática

## Cuándo usar
Sobre todo build sintetizado, y tras cualquier cambio de parche.

## Fórmula canónica (verificada en tlicompendium / tlidb)
```
Daño = Base
     × (1 + Σ Increased)
     × Π(1 + Moreᵢ)
     × (1 + Σ Gain)
     × CritMult (si aplica)
```
- Attack: `(base+added) × effectiveness`. Spell: `base + (added × effectiveness)`.
- Flat entra al bucket base; no se multiplica flat-con-flat.
- Skill level 21–30: +10% more/nivel; 31+: +8% more/nivel.
- Resistencias cap 75% (90% pasivas). Armadura: DR = A/(A×0.9+30000), máx 80%, 60% a no-físico.

## Pasos
1. Cargar el build y extraer sus modificadores por bucket.
2. Comprobar que ningún "more" se trate como "increased" (suma vs producto).
3. Comprobar que el daño base y effectiveness son coherentes con el tipo (Attack/Spell).
4. Ejecutar `python lab/damage_engine.py --check <build>` para un DPS puntual.
5. Ejecutar `python lab/tests.py` → el ejemplo ancla (Ice Lances) debe dar 1263. Si falla, el motor o el build están mal.
6. Reportar desglose bucket por bucket (didáctico) y bandera de coherencia.

## Salida
`estimacion.dps` + `confianza` + log de desglose. Si incoherente → `estimacion.confianza: baja` y nota.
