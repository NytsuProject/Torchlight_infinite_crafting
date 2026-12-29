# Recursos, datos y procedencia

Actualizado: 2026-12-29

## Regla de verificación

Un registro o icono no se considera verificado solo porque aparece en un repositorio de datos.
`scripts/build_lab_catalog.py` importa datos, no artwork. `scripts/verify_assets.py` comprueba
archivos locales, firmas de imagen, IDs, coordenadas, enlaces y copias de despliegue; **no descarga
imágenes ni concede licencias**.

Los repositorios usados durante la compilación conservan sus avisos de licencia en `licenses/`.
Esa licencia cubre su código/datos según el aviso del proyecto, pero no demuestra por sí sola que
el autor pueda redistribuir arte oficial de *Torchlight: Infinite*. Las referencias a
`cdn.tlidb.com` son metadatos de auditoría, no una licencia ni una garantía de disponibilidad.

## Fuentes y snapshot

- `data/lab_catalog.json` y `data/asset_manifest.json` son el catálogo SS14 versionado del laboratorio.
  No se sobrescriben con los datos de la referencia externa.
- `data/reference_assets.json` es un manifiesto **separado** generado desde
  `TomSelleck09/TLI-Dummy-Lab`, commit `6c2ddea00cf33278d0ce1c313f33e620aa448523`.
- La referencia declara código MIT. Sus nombres, datos y arte del juego pertenecen a sus propietarios;
  no se afirma que ese arte o esos datos sean MIT. Es una herramienta fan-made no oficial.
- `web/assets/reference/tli/` contiene 3.235 archivos locales de la referencia (aprox. 45 MB).
  Las capturas grandes de slates no se copian; los iconos y las cartas necesarias sí están indexados.

## Cobertura local verificada

La última auditoría offline da `status=ok`, sin errores:

| Grupo | Registros con recurso local |
|------|-----------------------------:|
| Skills y soportes | 919 / 919 |
| Héroes/traits | 28 / 28 |
| Nodos de trait | 195 / 195 |
| Nodos de trees | 882 / 882 |
| Core talents | 132 / 132 |
| Bases / legendaries | 627 / 627 y 337 / 337 |
| Pactspirits / Kismets | 181 / 181 y 46 / 46 |
| Followers / Hero Memories | 4 / 4 y 3 / 3 |
| Divinity slates | 1.130 / 1.130 |

El inventario total validado es de 3.295 archivos locales (3.235 de la referencia más 60 recursos
heredados). También se validan **882 coordenadas de nodos, 487 enlaces y 1.130 correspondencias
individuales de slates** entre el catálogo y el manifiesto. La coincidencia estructural no valida
por sí sola temporada, textos ni equivalencia visual.

### Slates: exactos y fallbacks

El catálogo de slates conserva 1.130 efectos y 198 IDs reutilizados por nombres genéricos. No se
cambian esos IDs SS14: el índice `slateRecords` usa `id + pool + kind + effectKey` para distinguirlos.
Una build genera y exporta también `pool`, `kind` y `effect` para poder abrir el registro correcto.

- **972 emparejamientos exactos** por efecto completo dentro del pool, nombre de core o icono explícito
  de Ethereal Prism.
- **158 fallbacks explícitos** de pool/tipo cuando la referencia no publica un icono individual.
- **6 ambigüedades** donde varios nodos tienen el mismo efecto pero iconos distintos; se usa el fallback
  del pool y no se elige un nodo al azar.
- Si un build antiguo solo guarda `id` y nombre y ese ID es ambiguo, el registro devuelve
  `ambiguous-record` y muestra iniciales; no adivina el effect ni el icono.

Los fallbacks tienen `referenceNote` y `isFallback` en el registro de asset. La ficha de sistema lo
indica en texto; no se presentan como arte individual exacto. Las URLs remotas nunca se cargan
automáticamente por esta SPA.

## Datos importados y límites

- `data/lab_catalog.json`: 919 skills, 30 trees, 627 bases, 337 legendarios, 46 kismets, 3
  memorias, 4 followers y 38 tipos de afijos.
- Las reglas de soporte tienen `unresolved=919`; el editor no marca combinaciones como incompatibles
  por ese dato. Las reglas se conservan para revisión, no para afirmar compatibilidad.
- `Ralph's Dreadcrest` todavía no tiene `baseName`/`baseId`; no se fuerza una asociación ambigua.
  `Crosser` se asocia a `Rock Claymore`.
- IDs duplicados de bases se desambiguan preservando los IDs únicos existentes.
- `skill_stats_owner.json` conserva overrides manuales. `Blizzard` tiene `Cooldown: null`; varias
  habilidades conservan cooldowns de `0.5 s`, pendientes de verificación.
- `True Flame Immolation = 7352` y `Barrier Burst = 1750` son mappings manuales conservados.
  `Cold Pulse`, `Burst` y `Burst Blast` no tienen ID conocido.
- El diseñador es local y rules-based: genera propuestas inspeccionables/exportables, pero no calcula
  DPS, no valida compatibilidad completa y no envía el texto a un servidor.

## Reproducibilidad

```bash
# Fuente de datos SS14 (cuando se actualice el vendor)
python3 scripts/build_lab_catalog.py --vendor-dir /ruta/fuentes/TorchOfBuilding-main

# Arte y manifiesto separado de TLI-Dummy-Lab
node scripts/import_reference_assets.mjs /ruta/a/TLI-Dummy-Lab
python3 scripts/sync_data.py

# Pruebas y auditoría
node tests/lab_model.test.cjs
node tests/lab_assets.test.cjs
python3 lab/tests.py
python3 scripts/verify_assets.py --output /tmp/tli-assets-audit.json
```

El vendor/reference directory es una fuente de compilación temporal, no se incluye en la entrega.
Los datos generados y los manifiestos se guardan en `data/` y se copian a `web/assets/data/` para
carga bajo demanda. `web/assets/js/data.js` contiene el catálogo inicial de la aplicación.

## Sitio estático

No requiere framework ni build step. Para probarlo:

```bash
cd web
python3 -m http.server 8000
```

Abrir `http://localhost:8000/`. Las rutas principales son `#/designer`, `#/library`, `#/catalog`,
`#/sources` y `#/inspector/<id>`. Una build compartida usa
`#/inspector/shared?code=<payload>` y se procesa localmente en solo lectura; no se envía a un
servidor. Las builds guardadas usan `localStorage`.

jsdom puede comprobar arranque, rutas, modales y serialización, pero no valida layout real, carga de
imágenes en un navegador ni eventos táctiles completos. Esos puntos quedan fuera de la auditoría
automática hasta hacer una prueba visual en navegador.
