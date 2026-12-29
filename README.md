# 🔥 Torchlight Infinite — Laboratorio de Theorycrafting

> Repositorio central para un **laboratorio vivo de theorycrafting** de *Torchlight: Infinite* (TLI).
> Genera builds actualizadas, hace **verificación matemática** y **simulaciones teóricas** sobre todos los
> sistemas actuales y próximos, vigila buffs/nerfs, y publica todo en una web profesional, didáctica y fácil.

---

## 📌 Estado actual del juego (snapshot 2026-12-29)

| Dato | Valor |
|------|-------|
| Temporada vigente | **SS14 «Tartarus»** (desde 16-oct-2026, ~3 meses) |
| Siguiente temporada | **SS15** + crossover **Assassin's Creed** → **14-ene-2027** (preview 8-ene-2027) |
| Héroes / Traits | **12 héroes**, **28 traits** en total (SS14) |
| Nuevo trait SS14 | Youga 3 «The Ultimate One» (Clockwork Core + Spell Tangles) |
| Sistemas nuevos SS14 | Followers (Tartarus), Afterlight a núcleo, Pactspirits nuevos, 7 skills + ~50 soportes, 5 legendarios, Divine Ascent 150 pisos, Star's Fall en Supreme Showdown |
| Servidor Hardcore | «The Unbound» (permadeath) activo en SS14 |

> ⚠️ El juego es **estacional y los números cambian cada parche**. Todo lo numérico de este repo debe tratarse
> como **datos verificables contra fuentes**, no como verdad absoluta. El laboratorio tiene un protocolo de
> actualización por eso mismo.

---

## 🧭 Qué contiene este repo

```
Torchlight_infinite_crafting/
├── README.md                      # Este archivo
├── docs/
│   ├── prompt_laboratorio.md      # 🧠 PROMPT MAESTRO del laboratorio (el entregable principal)
│   ├── prompt_diseno_web.md       # 🎨 Prompt para el diseñador web que construyó el sitio
│   ├── glosario.md                # Términos del juego (hero/trait, slate, pactspirit, corrosion…)
│   └── fuentes.md                 # Fuentes autorizadas y cómo verificarlas
├── skills/                        # 🛠️ Skills modulares del agente (formato skill de agente)
│   ├── investigar_juego/          # Buscar, contrastar y corroborar info del juego
│   ├── sintetizar_build/          # Generar builds estructurados (JSON)
│   ├── verificacion_matematica/   # Chequear la fórmula de daño y consistencia numérica
│   ├── simulacion_teorica/        # Simulaciones (Monte Carlo, análisis de sensibilidad)
│   ├── vigilancia_cambios/        # Watcher de parches / buffs / nerfs
│   └── publicar_web/              # Desplegar la web a GitHub Pages
├── data/                          # 🗄️ FUENTE DE VERDAD (JSON, editado por el lab)
│   ├── heroes.json                # 12 héroes, 28 traits
│   ├── sistemas.json              # Todos los sistemas (skills, pactspirits, slates, towers…)
│   ├── formula_dano.json          # Estructura de la fórmula de daño + ejemplo verificado
│   ├── parche_ss14.json           # Resumen SS14 + balance de diciembre 2026
│   ├── proximos.json              # SS15 + Assassin's Creed
│   ├── fuentes.json               # Catálogo de fuentes con URLs y nivel de confianza
│   ├── tiers_ss14.json            # Tier list SS14 de comunidad (S/A/B) con marcas de nerf
│   ├── legendarios_ss14.json      # 5 legendarios nuevos SS14 (stats + drop)
│   ├── followers.json             # Sistema de Followers (4 especies, origin/ultimate)
│   ├── skills_ss14.json           # Skills activos nuevos SS14 con descripciones
│   ├── builds.json                # 6 builds de ejemplo (dos con marca de nerf dic-2026)
│   ├── builds_replica.json        # ✅ NUEVA: builds REPLICA COMPLETA (talentes/nodos, soportes lvl, gear crafteo+affixes+corrosion, pactspirits, followers, memories, insignias, prisms, curses)
│   ├── replicas/                  # ✅ Guías markdown detalladas para replicar cada build en el juego
│   └── refdata_tli_dummy_lab/     # ✅ DATOS DE REFERENCIA REALES (importados de TLI-Dummy-Lab): skills (289), soportes (497), talentos (30 árboles), pactspirits (181), followers, daño base por nivel, defaults/caps
├── lab/                           # ⚙️ Motor de cálculo y simulación (Python, runnable)
│   ├── damage_engine.py           # Fórmula de daño VERIFICADA + fidelidad: aficiones (Frostbite/Numbed), penetración, defensas, DR, DoT
│   ├── build_model.py             # ✅ MODELO DE BUILDS por modificadores con condiciones (inspirado en TLI-Dummy-Lab) + refdata real del juego
│   ├── crear_build.py             # ✅ CLI para CREAR builds: --lookup/--search skill real + --mod modificadores + condiciones
│   ├── simulador.py               # CLI: DPS + Monte Carlo (aficiones/pen) + sensibilidad + TTK
│   ├── render_replica.py          # ✅ Genera guías markdown de replica completa desde builds_replica.json
│   ├── builds_ejemplo.json        # Builds de ejemplo anclados a fuentes
│   └── tests.py                   # Tests que validan el motor contra el ejemplo oficial + nueva fidelidad + build_model
├── web/                           # 🌐 Sitio web estático (GitHub Pages listo)
│   ├── index.html
│   ├── README.md
│   ├── assets/css/styles.css
│   ├── assets/js/data.js          # Generado desde data/ por scripts/sync_data.py
│   ├── assets/js/app.js           # Render de secciones + calculadora + simulador
│   └── assets/js/calculator.js    # Fórmula de daño en JS (espejo de lab/)
└── scripts/
    ├── sync_data.py               # data/*.json → web/assets/js/data.js (fuente única)
    ├── build_lab_catalog.py       # Compila el catálogo desde fuentes locales
    ├── import_reference_assets.mjs # Importa arte/manifiesto local de TLI-Dummy-Lab
    ├── verify_assets.py           # Verifica archivos/IDs/coordenadas, sin descargar artwork
    └── empaquetar.sh              # Crea el .zip de entrega
```

Las pruebas del modelo y de assets están en `tests/lab_model.test.cjs` y `tests/lab_assets.test.cjs`.

`npx`/dependencias no son necesarias para la web. La prueba del modelo se ejecuta con
`node tests/lab_model.test.cjs` y la auditoría de recursos con `node tests/lab_assets.test.cjs`;
la procedencia y los límites de las imágenes están en `docs/RECURSOS_Y_DATOS.md`.

## SPA de propuestas y recursos locales

`web/index.html` abre el Diseñador IA, Mis builds, Catálogo, Fuentes y el inspector de builds.
El diseñador genera propuestas con reglas locales; se pueden inspeccionar, exportar en JSON y
compartir como enlaces autocontenidos en solo lectura. Los recursos de TLI-Dummy-Lab se sirven
desde `web/assets/reference/tli/` y el manifiesto separado `data/reference_assets.json` registra
procedencia y fallbacks. No se sobrescriben los datos SS14 ni se cargan CDN remotos automáticamente.

---

## 🚀 Cómo usar el laboratorio

1. **Alimenta la fuente de verdad**: el laboratorio (ver `docs/prompt_laboratorio.md`) investiga y vuelva
   datos verificados a `data/*.json`.
2. **Genera builds**: `python lab/simulador.py --build lab/builds_ejemplo.json` produce DPS + simulación.
3. **Crea builds (nuevo modelo, datos reales)**: `python lab/crear_build.py --lookup "Ice Lances"`
   para ver el daño base real del juego, y `python lab/crear_build.py --skill "Ice Lances" --mod
   "Weapon:damage:increased:400" ...` para armar un build con modificadores y condiciones. El modelo
   (`lab/build_model.py`) usa la refdata importada de TLI-Dummy-Lab (289 skills, 497 soportes, 30
   árboles de talento, 181 pactspirits).
4. **Verifica el motor**: `python lab/tests.py` (debe pasar contra el ejemplo canónico de daño).
4. **Replica completa**: `python lab/render_replica.py` genera guías markdown con **absolutamente toda la
   información para replicar un build en el juego** (talentes + nodos, skills + soportes con nivel, gear con
   crafteo/affixes/corrosion, pactspirits/mascotas, followers, memories, insignias, prisms, curses) en
   `data/replicas/`. Los datos lisos viven en `data/builds_replica.json`.
5. **Sincroniza la web**: `python scripts/sync_data.py` regenera `web/assets/js/data.js` y las copias
   bajo demanda. Si cambian las fuentes del catálogo, ejecuta antes `build_lab_catalog.py`.
6. **Prueba**: `node tests/lab_model.test.cjs`, `node tests/lab_assets.test.cjs`,
   `python lab/tests.py` y `python scripts/verify_assets.py`.
7. **Despliega**: sube el repo a GitHub y activa **Settings → Pages → branch `main` / `(root)`**.
   La carpeta `web/` es el sitio. La SPA incluye Diseñador IA, Mis builds, Catálogo, Fuentes e
   inspector; el laboratorio, las réplicas y las herramientas theorycrafting (Calculadora, Simulador,
   Sistemas, Parches, Novedades y Fuentes) conservan sus propios datos.

### 📐 Fidelidad del motor (lab/damage_engine.py)

El motor reproduce la fórmula canónica (Increased aditivo · More multiplicativo · Gain post-capas) y añade
los sistemas que determinan el daño real en SS14:

- **Aficiones**: *Frostbite* (rating → +% cold dmg taken) y *Numbed* (stacks → +% lightning dmg taken).
- **Penetración**: elemental + erosión (reduce resistencias efectivas).
- **Defensas**: armadura (DR `A/(A·0.9+30000)`, cap 80%), resistencias (cap 75%/90%), evasión y bloqueo → EHP.
- **Nivel de skill**: +10% more (21-30) / +8% (31+), crit, cast speed, effectiveness.
- **Simulador**: Monte Carlo con varianza de crit/rolls/aficiones, sensibilidad por estadística y TTK.

---

## 📦 Entrega (.zip)

El script `scripts/empaquetar.sh` genera `Torchlight_infinite_lab.zip` con TODO el contenido
(documentación, skills, datos, motor y web). Ábrelo y súbelo a tu repo de GitHub asignado; la web
funciona nativa en GitHub Pages.

---

## 🤖 Sobre la veracidad

Este laboratorio **no inventa números**. Cada cifra lleva una fuente (`data/fuentes.json`) y un nivel de
confianza. El protocolo de actualización (en `docs/prompt_laboratorio.md`) obliga a contrastar
patch notes oficiales con bases de datos comunitarias y marcar desacuerdos. Las listas de tier son
*instantáneas de comunidad*, no rankings definitivos.

**Fuentes primarias recomendadas:** patch notes oficiales (tlidb.com), TLI Compendium, Torchlight Infinite Wiki,
MUSA bots (clases), VHPG (tier list/legendarios), TLI FAQ (tier list), Inven Global (noticias), Steam (descripción oficial).
