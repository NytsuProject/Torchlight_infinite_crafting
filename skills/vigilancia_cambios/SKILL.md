---
name: vigilancia_cambios
description: Vigilar patch notes de Torchlight: Infinite, clasificar buffs/nerfs/reworks, y re-etiquetar builds afectados automáticamente.
---

# Skill: Vigilancia de cambios

## Cuándo usar
Cada ejecución del lab y tras cualquier señal de parche (reddit, noticias).

## Pasos
1. Leer patch notes oficiales (`oficial_tlidb`) y diff contra `data/parche_*.json`.
2. Clasificar cada línea: `buff | nerf | rework | sistema | qol`.
3. Para cada `nerf`/`buff` de trait/skill/affix, buscar en `data/builds.json` builds que lo usen.
4. Marcar esos builds `"afectado": true` y añadir una nota con el diff.
5. Generar `data/parche_ssXX.json` con: temporada, fecha, diff legible, builds afectados.
6. Disparar `simulacion_teorica` (what-if) sobre afectados y reportar % de cambio.
7. `sync_data.py` + `publicar_web` para reflejar en la sección "Parches & Cambios".

## Ejemplo real (SS14 → dic-2026, verificado)
- **Nerfs**: Rehan 2 (Berserk dmg), Selena 2 (Terra dmg −20→0% low trait), Rosa 2 (elemental, Born to Cleanse),
  Sage/Licorice Note (Razor Leaf, Scattered Spore, Everlasting Nectar cap 60–100%→30–70%), Thorns Domain,
  Tidal Spring, Hand of the Abyss, Thunderstorm Zone, Whirlwind/Berserking Blade, freeze rings.
- **Buffs**: Meteor base dmg 332–616→465–863, Electric Overload 15%→16%, Youga 3 (nuevo).

## Salida
`data/parche_ssXX.json` + lista de builds re-etiquetados + resumen para web.
