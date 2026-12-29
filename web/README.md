# 🌐 Sitio web del Laboratorio — Torchlight Infinite

Sitio estático, sin build step, listo para **GitHub Pages**. Toda la información viene de
`assets/js/data.js`, que es **auto-generado** desde `../data/*.json` por `../../scripts/sync_data.py`
(fuente única de verdad). **No edites los números en el HTML.**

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
- `assets/js/app.js` — render de secciones + calculadora + simulador.

## Secciones

Inicio · Héroes · Builds · Calculadora · Sistemas · Parches · Simulador · Fuentes.

## Actualizar datos

```bash
# en la raíz del repo
python3 scripts/sync_data.py
```

Luego despliega la carpeta `web/` en GitHub Pages (Settings → Pages → rama que contiene `web/`).
