---
name: investigar_juego
description: Buscar, contrastar y corroborar información actualizada de Torchlight: Infinite (temporada, héroes/traits, skills, parches) contra fuentes autorizadas, y volcarla a data/ con trazabilidad de fuente y confianza.
---

# Skill: Investigar el juego

## Cuándo usar
Al iniciar el lab, cada N horas, o cuando se sospeche un parche/ temporada nueva.

## Pasos
1. **Estado de temporada**: confirmar temporada vigente, fecha inicio/fin y próxima temporada.
   - Fuentes: `inven`, `steam`, `arpgfinder`.
2. **Roster**: listar 12 héroes y sus traits (28 en SS14). Fuente: `musabots` + `oficial_tlidb`.
3. **Mecánicas de trait/skill**: para el héroe objetivo, extraer tags (Attack/Spell, elementos),
   recursos y sinergias. Fuente: `oficial_tlidb` + `tlicompendium`.
4. **Parches**: leer patch notes oficiales; extraer buffs/nerfs/sistemas nuevos.
5. **Contrastar**: cada cifra debe tener ≥2 fuentes. Anotar desacuerdos.
6. **Volcar a `data/`**:
   - `data/heroes.json` (héroes/traits)
   - `data/sistemas.json` (estado + sistemas)
   - `data/parche_ss14.json` (parche + balance dic-2026)
   - `data/proximos.json` (SS15 + Assassin's Creed)
   - `data/fuentes.json` (catálogo)
7. Cada dato numérico lleva: `"source_id"`, `"confianza"` (`alta|media|baja`), `"visto_en"` (fecha).
8. Si falta una cifra: `"fuente":"PENDIENTE"`, `"confianza":"baja"`. Nunca inventar.

## Salida
Objetos JSON en `data/` actualizados + un breve resumen de novedades para el log del lab.
