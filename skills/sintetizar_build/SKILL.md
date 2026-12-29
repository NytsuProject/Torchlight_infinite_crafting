---
name: sintetizar_build
description: Generar builds estructurados (JSON) para un héroe/trait de Torchlight: Infinite usando todos los sistemas actuales y próximos, respetando el schema de data/builds.json.
---

# Skill: Sintetizar build

## Cuándo usar
Tras `investigar_juego`, para producir o actualizar un build.

## Pasos
1. Elegir `hero` + `trait` y etapa (`league_start` | `endgame` | `bossing` | `mapping` | `currency`).
2. `key_skill`: skill firma con tags correctos (Attack/Spell, elementos).
3. Armar `componentes`:
   - `active_skills` + `support_skills` (hasta 5 links; Magnificent/Noble en 3 y 5).
   - `pactspirits` (Battle/Drop, hasta 3 c/u).
   - `divinity_slates` (hasta 6 mods; legendary mediums).
   - `legendary_gear` + objetivo de `corrosion` (Arrogance/Desecration).
   - `followers` (Tartarus Skills) si aplica la temporada.
   - `afterlight`, `supreme_showdown`, `divine_ascent`, `compasses` si el build los usa.
4. `scaling`: `primary` (spell/attack) y `tags`.
5. `estimacion`: dejar `"PENDIENTE"` hasta que `verificacion_matematica` + `simulacion_teorica` corran.
6. `fuentes`: ids de fuentes usadas. `notas`: advertencias (p. ej. "Youga 3 es nuevo en SS14, validar").
7. `tier`/`tier_tipo`: solo `community_snapshot` si viene de tier list; nunca afirmar como definitivo.

## Schema
Ver `docs/prompt_laboratorio.md` §6. Validar contra `lab/builds_ejemplo.json`.

## Salida
Un objeto build añadido a `data/builds.json` y reflejado en la web tras `sync_data.py`.
