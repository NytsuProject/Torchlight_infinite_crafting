---
name: publicar_web
description: Regenerar web/assets/js/data.js desde data/ y desplegar el sitio estático a GitHub Pages sin errores de consola.
---

# Skill: Publicar web

## Cuándo usar
Tras cualquier cambio en `data/` (nuevo build, parche, actualización de temporada).

## Pasos
1. `python scripts/sync_data.py` → regenera `web/assets/js/data.js` desde `data/*.json`
   (fuente única; la web no tiene datos hardcodeados).
2. Validar `web/index.html`: abrir en servidor local (`python -m http.server` en `web/`) y revisar consola.
   - Sin errores JS, sin dependencias externas rotas, datos cargan.
3. Verificar secciones: Inicio, Héroes, Builds, Calculadora, Sistemas, Parches, Simulador, Fuentes.
4. Commit + push a la rama que alimenta Pages (por defecto `main`, carpeta `web/`).
5. GitHub: Settings → Pages → source `main` / `(root)` o `/web`. Confirmar despliegue.

## Restricciones
- No hardcodees cifras en el HTML; todo via `window.TLI_DATA`.
- El sitio debe funcionar abierto directamente desde `index.html`.
- Sin trackers ni scripts de terceros no autorizados.

## Salida
Sitio actualizado en GitHub Pages + confirmación de despliegue.
