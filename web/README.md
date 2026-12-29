# 🌐 Sitio web del Laboratorio — Torchlight Infinite

Sitio estático, sin build step, listo para **GitHub Pages**. Toda la información viene de
`assets/js/data.js`, que es **auto-generado** desde `../data/*.json` por `../../scripts/sync_data.py`
(fuente única de verdad). **No edites los números en el HTML.**

El catálogo completo se carga desde `assets/data/lab_catalog.json`. La shell, el editor, el modelo,
la persistencia y las rutas legacy son módulos locales: no hay backend ni build step.

## Previsualizar en local

```bash
cd web
python3 -m http.server 8000
# abre http://localhost:8000
```

(Sirve con un servidor, no con `file://`, para que `data.js` cargue correctamente en todos los navegadores.)

## Estructura

- `index.html` — página y navegación.
- `assets/css/styles.css` — estilos (tema oscuro ARPG).
- `assets/js/data.js` — **auto-generado**; no editar a mano.
- `assets/js/calculator.js` — fórmula de daño (espejo de `lab/damage_engine.py`).
- `assets/js/app.js` — shell SPA, rutas, biblioteca, comparador y base de datos.
- `assets/js/laboratory.js` — editor e inspector de builds.
- `assets/js/model.js`, `store.js`, `assets.js` — modelo v1, persistencia local y recursos.
- `assets/js/legacy.js` — calculadora/simulador y secciones históricas.
- `assets/data/lab_catalog.json` — catálogo completo generado; carga bajo demanda.

## Secciones

Inicio · Biblioteca · Laboratorio · Mis builds · Base de datos · Comparador · Archivo theorycrafting
(Calculadora, Simulador, Héroes, Builds, Sistemas, Parches, Novedades y Fuentes).

## Actualizar datos

```bash
# en la raíz del repo
python3 scripts/sync_data.py
```

También regenera `web/assets/data/lab_catalog.json` y `asset_manifest.json`. No edites esos archivos
manualmente. Antes de publicar, revisa `../docs/RECURSOS_Y_DATOS.md`: las imágenes remotas no están
verificadas ni licenciadas automáticamente.

Pruebas locales:

```bash
cd ..
node tests/lab_model.test.cjs
python3 lab/tests.py
python3 scripts/verify_assets.py
```

Luego despliega la carpeta `web/` en GitHub Pages (Settings → Pages → rama que contiene `web/`).
