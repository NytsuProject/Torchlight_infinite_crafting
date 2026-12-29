# Recursos, datos y procedencia

Actualizado: 2026-12-29

## Regla de verificación

Un registro o icono no se considera verificado solo porque aparece en un repositorio de datos.
`scripts/build_lab_catalog.py` importa datos, no artwork. `scripts/verify_assets.py` comprueba
archivos locales, firma WebP, IDs únicos y copias de despliegue; **no descarga imágenes ni concede
licencias**.

Los repositorios usados durante la compilación tienen LICENSE MIT y GPL-3.0 en `licenses/`.
Esa licencia cubre su código/datos según el aviso del proyecto, pero no demuestra por sí sola que
el autor pueda redistribuir arte oficial de *Torchlight: Infinite*. Las referencias a
`cdn.tlidb.com` son metadatos de auditoría, no una licencia ni una garantía de disponibilidad.

### Estado de las imágenes

- Hay 60 referencias WebP locales parciales en `web/assets/torchlight/talents/`.
- El catálogo contiene 2.188 referencias de imagen relativas; hay 42 apariciones de URLs de imagen
  remotas (33 URLs únicas), pendientes de verificación individual.
- `web/assets/js/assets.js` usa esos archivos cuando existen y muestra iniciales cuando falta una
  imagen o falla su carga. No se muestran emojis como sustitutos.
- Los nombres de recursos, CDN y licencias no deben interpretarse como aprobación de uso comercial.

## Datos importados y límites

- `data/lab_catalog.json`: 919 skills, 30 trees, 627 bases, 337 legendarios, 46 kismets, 3
  memorias, 4 followers y 38 tipos de afijos.
- Las reglas de soporte tienen unresolved=919; el editor no marca combinaciones como incompatibles
  por ese motivo. Las reglas se conservan para revisión, no para afirmar compatibilidad.
- `Ralph's Dreadcrest` todavía no tiene `baseName`/`baseId`; no se fuerza una asociación ambigua.
  `Crosser` se asocia a `Rock Claymore`.
- IDs duplicados de bases se desambiguan preservando los IDs únicos existentes.
- `skill_stats_owner.json` conserva overrides manuales. `Blizzard` tiene `Cooldown: null`; varias
  habilidades conservan cooldowns de `0.5 s`, pendientes de verificación.
- `True Flame Immolation = 7352` y `Barrier Burst = 1750` son mappings manuales conservados.
  `Cold Pulse`, `Burst` y `Burst Blast` no tienen ID conocido.

## Reproducibilidad

```bash
python3 scripts/build_lab_catalog.py --vendor-dir /ruta/fuentes/TorchOfBuilding-main
python3 scripts/sync_data.py
node tests/lab_model.test.cjs
python3 lab/tests.py
python3 scripts/verify_assets.py
```

El vendor directory es una fuente de compilación temporal, no se incluye en la entrega. Los datos
generados y el manifiesto se guardan en `data/` y se copian a `web/assets/data/` para carga bajo
demanda. `web/assets/js/data.js` contiene el catálogo inicial de la aplicación.

## Sitio estático

No requiere framework ni build step. Para probarlo:

```bash
cd web
python3 -m http.server 8000
```

Abrir `http://localhost:8000/`. Los enlaces de builds usan `#/compartir/<payload>` y se procesan
localmente; no se envía la build a un servidor. Las builds guardadas usan `localStorage`.
