/* Torchlight Infinite — AI proposal designer and local game inspector. */
(function () {
  "use strict";
  const D = window.TLI_DATA || {};
  const M = window.TLI_Model;
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const esc = value => String(value == null ? "" : value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
  const fmt = (value, digits = 0) => value == null || value === "" ? "—" : Number(value).toLocaleString("es-ES", { maximumFractionDigits: digits });
  const list = value => Array.isArray(value) ? value : [];
  const state = {
    catalog: null, manifest: null, referenceAssets: null, assets: null, store: null,
    route: "designer", inspectorBuild: null, inspectorTab: "summary", inspectorTree: null,
    shared: null, sharedError: null, talentView: { scale: 1, x: 0, y: 0 },
    designer: { brief: "Quiero un daño elemental fuerte, con habilidades pasivas y talentos bien conectados.", goal: "spell", heroId: "", level: 60 },
    library: { q: "" }, catalogView: { tab: "skills", q: "", filter: "", page: 0 },
    modal: null, toastTimer: null, bootError: null,
  };

  const iconPaths = {
    flame: '<path d="M12 2c1 4-3 5-3 9 0 2 1 3 3 3 3 0 4-3 3-6 3 2 5 5 5 8a8 8 0 0 1-16 0c0-5 4-8 8-14Z"/><path d="M9 17c0-2 2-3 3-5 1 2 3 3 3 5a3 3 0 0 1-6 0Z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', save: '<path d="M5 3h12l2 2v16H5z"/><path d="M8 3v6h8V3M8 21v-7h8v7"/>',
    share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 10.5 6.8-4M8.6 13.5l6.8 4"/>',
    download: '<path d="M12 3v12m-5-5 5 5 5-5M4 19h16"/>', upload: '<path d="M12 16V4m-5 5 5-5 5 5M4 20h16"/>',
    search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>', close: '<path d="m6 6 12 12M18 6 6 18"/>',
    edit: '<path d="m4 16-1 5 5-1L20 8l-4-4Z"/><path d="m13 7 4 4"/>', copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V4H4v12h4"/>',
    arrow: '<path d="M5 12h14m-5-5 5 5-5 5"/>', back: '<path d="M19 12H5m5-5-5 5 5 5"/>',
    check: '<path d="m5 12 4 4L19 6"/>', alert: '<path d="M12 3 2 21h20Z"/><path d="M12 9v5m0 3v.1"/>',
    shield: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6Z"/>', sword: '<path d="m14 4 6-1-1 6-9 9-4-4Z"/><path d="m5 15-2 2 4 4 2-2M3 21l4-4"/>',
    skill: '<path d="m12 2 3 6 6 1-4 5 1 7-6-3-6 3 1-7-4-5 6-1Z"/>', tree: '<circle cx="12" cy="5" r="2"/><circle cx="5" cy="19" r="2"/><circle cx="19" cy="19" r="2"/><path d="M12 7v5m0 0-7 5m7-5 7 5"/>',
    gear: '<path d="M4 7h16v13H4zM8 7V4h8v3M8 12h8M8 16h5"/>', chart: '<path d="M4 20V10m6 10V4m6 16v-7m4 7H2"/>',
    filter: '<path d="M3 5h18l-7 8v6l-4 2v-8Z"/>', zoom: '<circle cx="10" cy="10" r="6"/><path d="m15 15 5 5M7 10h6m-3-3v6"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3m-9 0 1 14h10l1-14M10 11v6m4-6v6"/>', info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.1"/>',
    spark: '<path d="m12 2 2.2 6.8L21 11l-6.8 2.2L12 20l-2.2-6.8L3 11l6.8-2.2Z"/><path d="m19 2 .7 2.3L22 5l-2.3.7L19 8l-.7-2.3L16 5l2.3-.7Z"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-5 3-8 8-8s8 3 8 8"/>', layers: '<path d="m12 3 9 5-9 5-9-5Z"/><path d="m3 12 9 5 9-5M3 16l9 5 9-5"/>',
    eye: '<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.5"/>',
  };
  function uiIcon(name, className = "") { return `<svg class="ui-icon ${esc(className)}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${iconPaths[name] || iconPaths.info}</svg>`; }
  function brandMark() { return `<svg class="brand-mark" viewBox="0 0 48 48" fill="none" aria-hidden="true"><path d="M24 3 42 13v22L24 45 6 35V13Z" stroke="currentColor" stroke-width="1.5"/><path d="M25 9c2 7-5 9-5 15 0 4 3 6 6 5 5-1 6-6 3-10 5 4 7 8 5 13a10 10 0 0 1-18-1c-1-7 4-12 9-22Z" fill="currentColor" opacity=".9"/><path d="M18 33c1-4 5-5 7-9 2 4 5 5 5 9a6 6 0 0 1-12 0Z" fill="#171310"/></svg>`; }

  function assetTag(value, alt, className = "") {
    const asset = value || {}; const src = asset.src ? esc(asset.src) : "";
    return `<span class="asset ${esc(className)} ${src ? "" : "asset-missing"}" data-asset-status="${esc(asset.status || "missing")}" ${asset.referenceNote ? `title="${esc(asset.referenceNote)}"` : ""} >${src ? `<img src="${src}" alt="${esc(alt || "")}" loading="lazy" decoding="async">` : ""}<span class="asset-fallback" aria-hidden="true">${esc(asset.fallback || "?")}</span></span>`;
  }
  document.addEventListener("error", event => { const image = event.target; if (image && image.tagName === "IMG" && image.parentElement) { image.style.display = "none"; image.parentElement.classList.add("asset-failed"); } }, true);

  function toast(message, type = "info") {
    let node = $("#toast"); if (!node) { node = document.createElement("div"); node.id = "toast"; node.className = "toast"; document.body.appendChild(node); }
    node.className = `toast toast-${type} is-visible`; node.innerHTML = `${uiIcon(type === "error" ? "alert" : type === "success" ? "check" : "info")}<span>${esc(message)}</span>`;
    clearTimeout(state.toastTimer); state.toastTimer = setTimeout(() => node.classList.remove("is-visible"), 3800);
  }
  function openModal(title, body, options = {}) {
    state.modal = { title, body, options }; const root = $("#modal-root"); if (!root) return;
    root.innerHTML = `<div class="modal-backdrop" data-backdrop="true"><section class="modal ${options.wide ? "modal-wide" : ""}" role="dialog" aria-modal="true" aria-label="${esc(title)}" data-modal-panel><header class="modal-header"><div><span class="eyebrow">${esc(options.eyebrow || "Infinite · inspector")}</span><h2>${esc(title)}</h2></div><button class="icon-button" data-action="close-modal" aria-label="Cerrar">${uiIcon("close")}</button></header><div class="modal-body">${body}</div>${options.footer ? `<footer class="modal-footer">${options.footer}</footer>` : ""}</section></div>`;
    document.body.classList.add("modal-open"); const focusable = $("button, input, select, textarea", root); if (focusable) setTimeout(() => focusable.focus(), 0);
  }
  function closeModal() { state.modal = null; const root = $("#modal-root"); if (root) root.innerHTML = ""; document.body.classList.remove("modal-open"); }

  function heroRecord(value) {
    if (!state.catalog || !value) return null; const raw = value.hero || value; if (!raw) return null;
    return list(state.catalog.heroes).find(hero => hero.id === raw.id || hero.name === raw.name || M.slug(hero.shortName) === M.slug(raw.shortName || raw.name)) || raw;
  }
  function traitRecord(value) {
    const hero = heroRecord(value); const raw = value && value.trait; if (!hero || !raw) return raw || null;
    return list(hero.traits).find(trait => trait.id === raw.id || trait.name === raw.name) || raw;
  }
  function buildPortrait(value) {
    const hero = heroRecord(value); const trait = traitRecord(value) || (value && value.trait) || (hero && list(hero.traits)[0]);
    return state.assets ? state.assets.resolveHero(hero, trait) : { src: null, fallback: "?" };
  }
  function skillRecord(skill) {
    if (!skill || !state.catalog) return skill || null;
    return list(state.catalog.skills).find(record => record.id === skill.skillId || record.id === skill.id || record.name === skill.name || M.slug(record.name) === M.slug(skill.skillId || skill.name)) || skill;
  }
  function treeRecord(tree) {
    if (!tree || !state.catalog) return tree || null;
    return list(state.catalog.talentTrees).find(record => record.id === tree.id || record.name === tree.name || M.slug(record.name) === M.slug(tree.name || tree.id)) || tree;
  }
  function itemRecord(item) {
    if (!item || !state.catalog) return item || null; const equipment = state.catalog.equipment || {};
    return [...list(equipment.legendaries), ...list(equipment.bases)].find(record => record.id === item.catalogId || record.id === item.id || record.name === item.name || record.name === item.baseName) || item;
  }
  function slotLabel(build, slot) { const labels = { weapon: "Arma", offhand: "Mano izquierda", helmet: "Casco", chest: "Armadura", gloves: "Guantes", boots: "Botas", belt: "Cinturón", ring1: "Anillo I", ring2: "Anillo II", amulet: "Collar", unknown: "Sin clasificar" }; return labels[slot] || slot; }
  function systemLabel(key) { return ({ pactspirits: "Pactspirits", divinitySlates: "Divinity Slates", kismets: "Kismets", memories: "Hero Memories", followers: "Followers" })[key] || key; }

  function parseRoute() { const raw = location.hash.replace(/^#\/?/, "") || "designer"; const [path, query = ""] = raw.split("?"); const parts = path.split("/").filter(Boolean); return { name: parts[0] || "designer", id: parts[1] || null, params: new URLSearchParams(query) }; }
  function navigate(path) { const target = `#/${String(path).replace(/^\//, "")}`; if (location.hash === target) render(); else location.hash = target; }
  function updateNav(route) { $$("[data-route]").forEach(button => button.classList.toggle("active", button.dataset.route === route || (route === "inspector" && button.dataset.route === "library"))); }
  function setContent(html) { $("#content").innerHTML = html; }
  function renderLoading() { setContent(`<div class="loading-screen"><div class="loading-sigil">${brandMark()}</div><span class="eyebrow">Infinite · local inspector</span><h1>Preparando Tartarus</h1><div class="loading-line"><span></span></div><p>Cargando el catálogo y los iconos locales…</p></div>`); }
  async function fetchJson(path) { const response = await fetch(path, { cache: "force-cache" }); if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`); return response.json(); }
  function readSharedCode() {
    const route = parseRoute(); const code = route.params.get("code");
    if (route.name !== "inspector" || route.id !== "shared") return;
    if (!code || !state.store) { state.sharedError = "Falta el código de compartición."; state.shared = null; return; }
    try { state.shared = state.store.sharedFromCode(code); state.shared.readOnly = true; state.sharedError = null; }
    catch (error) { state.sharedError = error.message; state.shared = null; }
  }

  async function bootstrap() {
    bindEvents(); renderLoading();
    try {
      const [catalog, manifest, referenceAssets] = await Promise.all([fetchJson("assets/data/lab_catalog.json"), fetchJson("assets/data/asset_manifest.json"), fetchJson("assets/data/reference_assets.json")]);
      state.catalog = catalog; state.manifest = manifest; state.referenceAssets = referenceAssets;
    } catch (error) {
      state.bootError = `No se pudo cargar el catálogo completo (${error.message}).`;
      state.catalog = { heroes: [], skills: [], talentTrees: [], equipment: { bases: [], legendaries: [] }, pactspirits: [], slates: [], kismets: [], heroMemories: [], followers: [], equipmentSlotTemplate: [] };
      state.manifest = {}; state.referenceAssets = {};
    }
    state.assets = new window.TLI_Assets.AssetRegistry(state.catalog, state.manifest, D.iconos || {}, state.referenceAssets);
    state.store = new window.TLI_Store.BuildStore({ catalog: state.catalog, data: D });
    readSharedCode(); render(); if (state.bootError) toast(state.bootError, "error");
  }

  function render() {
    const route = parseRoute(); state.route = route.name; updateNav(route.name); closeModal(); const content = $("#content"); content.innerHTML = "";
    try {
      if (route.name === "designer" || route.name === "inicio") renderDesigner(content);
      else if (route.name === "library" || route.name === "mis-builds") renderLibrary(content);
      else if (route.name === "inspector" || route.name === "build") renderInspectorRoute(content, route);
      else if (route.name === "catalog" || route.name === "base-datos") renderCatalog(content);
      else if (route.name === "sources" || route.name === "fuentes") renderSources(content);
      else renderNotFound(content);
    } catch (error) { console.error(error); setContent(`<div class="error-state">${uiIcon("alert")}<h1>No se pudo abrir esta vista</h1><p>${esc(error.message)}</p><button class="button primary" data-action="retry">Reintentar</button></div>`); }
    if (window.scrollTo) window.scrollTo({ top: 0, behavior: window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }
  function renderNotFound(content) { setContent(`<div class="error-state">${uiIcon("alert")}<span class="eyebrow">404</span><h1>Este rastro no existe</h1><p>Vuelve al diseñador para crear una propuesta.</p><button class="button primary" data-route="designer">Volver al diseñador</button></div>`); }

  function renderDesigner(content) {
    const catalog = state.catalog; const heroes = list(catalog.heroes); const featured = heroes.find(hero => M.slug(hero.shortName) === "rehan") || heroes[0]; const featuredTrait = featured && list(featured.traits)[0];
    const portrait = state.assets.resolveHero(featured, featuredTrait); const skillNames = ["Blizzard", "Chain Lightning", "Berserking Blade"]; const skills = skillNames.map(name => list(catalog.skills).find(record => record.name === name)).filter(Boolean);
    const goals = window.TLI_Designer.GOALS; const recent = state.store.list().filter(item => item.metadata && item.metadata.source === "ai-local-designer").slice(0, 3);
    const ref = state.referenceAssets; const coverage = ref.skillCoverage || { resolved: list(catalog.skills).length, total: list(catalog.skills).length };
    setContent(`<section class="designer-hero"><div class="designer-copy"><div class="eyebrow"><span class="status-dot"></span> TLI · LOCAL AI PROPOSAL STUDIO</div><h1>Diseña la build.<br><span>Entra en el juego.</span></h1><p class="designer-lead">Describe tu idea y el diseñador monta una propuesta completa con héroe, skills, soportes, talentos, equipo y sistemas. Luego ábrela como dentro de Torchlight: Infinite.</p><div class="button-row"><button class="button primary large" data-action="focus-brief">${uiIcon("spark")} Diseñar con IA</button><button class="button ghost large" data-route="library">Ver mis builds ${uiIcon("arrow")}</button></div><div class="designer-proof"><span><b>${fmt(coverage.resolved)}/${fmt(coverage.total)}</b> skills con arte local</span><span><b>${fmt(Object.keys(ref.trees || {}).length)}</b> árboles emparejados</span><span><b>${fmt((ref.heroCoverage || {}).resolved || 0)}</b> traits con retrato</span></div></div><div class="designer-art"><div class="designer-art-glow"></div><div class="designer-portrait">${assetTag(portrait, featured && featured.name, "designer-portrait-image")}</div><div class="designer-skill-orbit">${skills.map((skill, index) => `<span class="orbit-skill orbit-${index + 1}">${assetTag(state.assets.resolveSkill(skill), skill.name, "orbit-icon")}<b>${esc(skill.name)}</b></span>`).join("")}</div><div class="designer-art-caption"><span class="eyebrow">ARTES LOCALES · TLI-DUMMY-LAB</span><b>${esc(featured && featured.name)}</b><small>${esc(featuredTrait && featuredTrait.name)} · retrato y skill icons del juego</small></div></div></section>
      <section class="designer-workbench" id="designer-workbench"><div class="designer-form-panel"><div class="panel-heading"><span class="eyebrow">01 / BRIEF PARA EL DISEÑADOR</span><h2>¿Qué quieres conseguir?</h2><p>El motor local usa el catálogo versionado. No envía tu texto a un servidor ni calcula DPS.</p></div><label class="field-label">Describe tu idea<textarea id="designer-brief" rows="4" data-designer-brief placeholder="Ej.: Quiero hielo, daño área y una build de minions para SS14">${esc(state.designer.brief)}</textarea></label><div class="designer-form-row"><label class="field-label">Enfoque<select data-designer-goal>${goals.map(goal => `<option value="${goal.id}" ${state.designer.goal === goal.id ? "selected" : ""}>${esc(goal.label)}</option>`).join("")}</select></label><label class="field-label">Héroe (opcional)<select data-designer-hero><option value="">Que elija el diseñador</option>${heroes.map(hero => `<option value="${esc(hero.id)}" ${state.designer.heroId === hero.id ? "selected" : ""}>${esc(hero.name)}</option>`).join("")}</select></label><label class="field-label">Nivel<input type="number" min="1" max="100" data-designer-level value="${esc(state.designer.level)}"></label></div><button class="button primary large full" data-action="generate-build">${uiIcon("spark")} Generar y montar la build</button><p class="form-footnote">${uiIcon("info")} Propuesta local de reglas sobre datos del catálogo; revisa siempre las compatibilidades no resueltas.</p></div><div class="designer-steps"><div class="panel-heading"><span class="eyebrow">02 / DEL TEXTO AL TABLERO</span><h2>Una propuesta, no un editor manual</h2></div><div class="designer-step"><span>01</span><div>${uiIcon("user")}<h3>Elige la dirección</h3><p>Objetivo, héroe y nivel orientan la selección.</p></div></div><div class="designer-step"><span>02</span><div>${uiIcon("layers")}<h3>La IA monta todo</h3><p>Habilidades, soportes, ranks, core talents, equipo y sistemas.</p></div></div><div class="designer-step"><span>03</span><div>${uiIcon("eye")}<h3>Inspecciona en detalle</h3><p>Abre cada icono y recorre el tablero como en el juego.</p></div></div></div></section>
      <section class="designer-recent"><div class="section-heading"><div><span class="eyebrow">03 / TU BIBLIOTECA LOCAL</span><h2>Últimas propuestas</h2></div><button class="text-button" data-route="library">Ver todas ${uiIcon("arrow")}</button></div>${recent.length ? `<div class="library-grid">${recent.map(buildCard).join("")}</div>` : `<div class="empty-state compact">${uiIcon("spark")}<h3>Tu próxima build empieza con una idea</h3><p>Genera la primera propuesta y quedará guardada en este navegador.</p></div>`}</section>`);
  }

  function filteredBuilds() { const q = state.library.q.toLowerCase(); return state.store.list().filter(build => !q || [build.name, build.hero && build.hero.name, build.trait && build.trait.name, ...list(build.skills).map(skill => skill.name)].join(" ").toLowerCase().includes(q)); }
  function buildCard(build) {
    const portrait = buildPortrait(build); const primary = list(build.skills)[0]; const skill = primary && skillRecord(primary); const isAI = build.metadata && build.metadata.source === "ai-local-designer";
    return `<article class="build-card library-card"><div class="build-card-head">${assetTag(portrait, build.hero && build.hero.name, "build-portrait")}<div class="build-card-title"><div class="build-labels"><span class="data-chip">${esc(build.gameVersion)}</span><span class="${isAI ? "local-chip" : "readonly-chip"}">${isAI ? "DISEÑADOR IA" : build.readOnly ? "COMUNIDAD" : "LOCAL"}</span></div><h3>${esc(build.name)}</h3><p>${esc(build.hero && build.hero.name || "Sin héroe")}${build.trait ? ` · ${esc(build.trait.name)}` : ""}</p></div></div><div class="build-card-skill">${assetTag(state.assets.resolveSkill(skill), primary && primary.name, "skill-icon")}<div><span>HABILIDAD PRINCIPAL</span><b>${esc(primary ? primary.name : "Sin configurar")}</b></div></div><div class="build-card-metrics"><div><span>TALENTOS</span><b>${M.talentSpent(build)} pts</b></div><div><span>EQUIPO</span><b>${Object.values(build.equipment.items || {}).filter(Boolean).length + list(build.equipment.unassigned).length} piezas</b></div></div><div class="build-card-tags">${list(build.skills).slice(0, 3).map(item => `<span>${esc(item.name)}</span>`).join("") || `<span class="muted">Sin skills</span>`}</div><div class="build-card-actions"><button class="button primary small" data-action="inspect-build" data-id="${esc(build.id)}">Inspeccionar ${uiIcon("arrow")}</button><button class="icon-button" data-action="export-build" data-id="${esc(build.id)}" title="Exportar JSON" aria-label="Exportar">${uiIcon("download")}</button>${!build.readOnly || isAI ? `<button class="icon-button danger" data-action="delete-build" data-id="${esc(build.id)}" title="Eliminar" aria-label="Eliminar">${uiIcon("trash")}</button>` : ""}</div></article>`;
  }
  function renderLibrary(content) {
    const builds = filteredBuilds(); const aiCount = builds.filter(build => build.metadata && build.metadata.source === "ai-local-designer").length;
    setContent(`<section class="page-heading"><div><span class="eyebrow">TU ESPACIO LOCAL</span><h1>Mis builds</h1><p>Propuestas del diseñador y ejemplos de comunidad. Todas se inspectan sin modificar el original.</p></div><button class="button primary" data-action="new-design">${uiIcon("plus")} Nueva propuesta</button></section><div class="library-toolbar"><label class="search-field">${uiIcon("search")}<input data-library-search placeholder="Buscar build, héroe o habilidad…" value="${esc(state.library.q)}"></label><span class="result-count">${builds.length} builds · ${aiCount} de IA</span></div>${builds.length ? `<div class="library-grid">${builds.map(buildCard).join("")}</div>` : `<div class="empty-state">${uiIcon("search")}<h2>No hay builds con este filtro</h2><p>Crea una propuesta nueva o cambia la búsqueda.</p><button class="button primary" data-action="new-design">Diseñar con IA</button></div>`}`);
  }

  function renderInspectorRoute(content, route) {
    let build = null;
    if (route.id === "shared") build = state.shared;
    else build = state.store.get(route.id) || (state.inspectorBuild && state.inspectorBuild.id === route.id ? state.inspectorBuild : null);
    if (!build) { content.innerHTML = `<div class="error-state">${uiIcon("alert")}<h1>Build no encontrada</h1><p>${esc(route.id === "shared" ? state.sharedError || "El enlace no contiene una build válida." : "Puede que se haya eliminado de este navegador.")}</p><button class="button primary" data-route="library">Volver a mis builds</button></div>`; return; }
    state.inspectorBuild = build; if (!state.inspectorTree && list(build.talents.trees)[0]) state.inspectorTree = list(build.talents.trees)[0].id;
    window.TLI_Inspector.render(content, build);
  }

  function catalogRecords() {
    const tab = state.catalogView.tab; const q = state.catalogView.q.toLowerCase(); const matches = record => !q || JSON.stringify(record).toLowerCase().includes(q);
    if (tab === "heroes") return list(state.catalog.heroes).filter(matches);
    if (tab === "traits") return list(state.catalog.heroes).flatMap(hero => list(hero.traits).map(trait => ({ hero, trait }))).filter(item => !q || `${item.hero.name} ${item.trait.name} ${item.trait.mechanics}`.toLowerCase().includes(q));
    if (tab === "skills") return list(state.catalog.skills).filter(record => (!state.catalogView.filter || record.category === state.catalogView.filter) && matches(record));
    if (tab === "talents") return list(state.catalog.talentTrees).filter(matches);
    if (tab === "equipment") return [...list(state.catalog.equipment.bases).map(record => ({ ...record, recordKind: "base" })), ...list(state.catalog.equipment.legendaries).map(record => ({ ...record, recordKind: "legendary" }))].filter(matches);
    if (tab === "systems") return [
      ...list(state.catalog.pactspirits).map(record => ({ ...record, systemKind: "pactspirits" })),
      ...list(state.catalog.slates).map(record => ({ ...record, systemKind: "divinitySlates" })),
      ...list(state.catalog.kismets).map(record => ({ ...record, systemKind: "kismets" })),
      ...list(state.catalog.heroMemories).map(record => ({ ...record, systemKind: "memories" })),
      ...list(state.catalog.followers).map(record => ({ ...record, systemKind: "followers" })),
    ].filter(matches);
    return [];
  }
  function catalogSystemAsset(record) {
    const key = record.systemKind;
    if (key === "divinitySlates") return state.assets.resolveSlate(record);
    if (key === "memories") return state.assets.resolveSystem("memories", record);
    return state.assets.resolveSystem(key, record);
  }
  function catalogCard(record) {
    const tab = state.catalogView.tab;
    if (tab === "heroes") { const trait = list(record.traits)[0]; return `<button class="database-card hero-database-card" data-action="catalog-hero" data-id="${esc(record.id)}">${assetTag(state.assets.resolveHero(record, trait), record.name, "database-portrait")}<div><span class="eyebrow">HÉROE</span><h3>${esc(record.name)}</h3><p>${list(record.traits).length} traits · arte local</p></div>${uiIcon("arrow")}</button>`; }
    if (tab === "traits") { const { hero, trait } = record; return `<button class="database-card trait-database-card" data-action="trait-info" data-hero-id="${esc(hero.id)}" data-trait-id="${esc(trait.id)}">${assetTag(state.assets.resolveHero(hero, trait), trait.name, "database-portrait")}<div><span class="eyebrow">${esc(hero.name.toUpperCase())} · TRAIT</span><h3>${esc(trait.name)}</h3><p>${list(trait.nodes).length} nodos con iconos locales</p></div>${uiIcon("arrow")}</button>`; }
    if (tab === "skills") return `<button class="database-card skill-database-card" data-action="catalog-skill" data-id="${esc(record.id)}">${assetTag(state.assets.resolveSkill(record), record.name, "database-skill")}<div><span class="eyebrow">${esc(String(record.category || "").toUpperCase())}</span><h3>${esc(record.name)}</h3><p>${esc(list(record.tags).slice(0, 3).join(" · ") || "Skill del juego")}</p></div>${uiIcon("arrow")}</button>`;
    if (tab === "talents") return `<button class="database-card tree-database-card" data-action="catalog-tree" data-id="${esc(record.id)}">${assetTag(state.assets.resolveTree(record), record.name, "tree-emblem")}<div><span class="eyebrow">ÁRBOL DE TALENTOS</span><h3>${esc(record.name)}</h3><p>${list(record.nodes).length} nodos · ${list(record.coreTalents).length} core talents</p></div>${uiIcon("arrow")}</button>`;
    if (tab === "equipment") return `<button class="database-card item-database-card rarity-${esc(record.rarity || "base")}" data-action="catalog-item" data-id="${esc(record.id)}">${assetTag(state.assets.resolveItem(record, record), record.name, "database-item")}<div><span class="eyebrow">${esc(record.recordKind === "legendary" ? "LEGENDARIO" : "BASE")} · ${esc(record.slot)}</span><h3>${esc(record.name)}</h3><p>${esc(record.type || "")}</p></div>${uiIcon("arrow")}</button>`;
    const key = record.systemKind; return `<button class="database-card system-database-card" data-action="catalog-system" data-key="${esc(key)}" data-id="${esc(record.id)}" data-pool="${esc(record.pool || "")}" data-kind="${esc(record.kind || "")}" data-effect="${esc(record.effect || "")}">${assetTag(catalogSystemAsset(record), record.name, "database-item")}<div><span class="eyebrow">${esc(systemLabel(key).toUpperCase())}</span><h3>${esc(record.name)}</h3><p>${esc(record.pool || record.style || record.kind || "Sistema del juego")}</p></div>${uiIcon("arrow")}</button>`;
  }
  function renderCatalog(content) {
    const tabs = [["skills", "Skills y pasivas"], ["traits", "Traits"], ["heroes", "Héroes"], ["talents", "Talentos"], ["equipment", "Equipamiento"], ["systems", "Sistemas"]]; const records = catalogRecords(); const pageSize = ["skills", "equipment", "systems"].includes(state.catalogView.tab) ? 48 : 24; const pages = Math.max(1, Math.ceil(records.length / pageSize)); state.catalogView.page = Math.min(state.catalogView.page, pages - 1); const visible = records.slice(state.catalogView.page * pageSize, state.catalogView.page * pageSize + pageSize);
    const filter = state.catalogView.tab === "skills" ? `<select data-catalog-filter><option value="">Todos los tipos</option>${["active", "support", "passive"].map(value => `<option value="${value}" ${state.catalogView.filter === value ? "selected" : ""}>${value === "active" ? "Activas" : value === "support" ? "Soportes" : "Pasivas"}</option>`).join("")}</select>` : "";
    setContent(`<section class="page-heading"><div><span class="eyebrow">CATÁLOGO LOCAL · TLI-DUMMY-LAB</span><h1>Todo el arte, a un clic</h1><p>Explora habilidades, pasivas, traits, héroes, trees y equipo con iconos descargados y servidos desde este repositorio.</p></div><span class="data-provenance-chip">${uiIcon("check")} Recursos locales</span></section><nav class="database-tabs">${tabs.map(([id, label]) => `<button class="${state.catalogView.tab === id ? "active" : ""}" data-action="catalog-tab" data-tab="${id}">${label}</button>`).join("")}</nav><div class="database-toolbar"><label class="search-field">${uiIcon("search")}<input data-catalog-search placeholder="Buscar en el catálogo…" value="${esc(state.catalogView.q)}"></label>${filter}<span class="result-count">${fmt(records.length)} registros</span></div><div class="database-grid">${visible.map(catalogCard).join("") || `<div class="empty-state">${uiIcon("search")}<h2>Sin resultados</h2><p>Cambia la búsqueda o el filtro.</p></div>`}</div>${pages > 1 ? `<div class="pagination"><button class="button secondary small" data-action="catalog-page" data-page="${state.catalogView.page - 1}" ${state.catalogView.page === 0 ? "disabled" : ""}>${uiIcon("back")} Anterior</button><span>Página ${state.catalogView.page + 1} de ${pages}</span><button class="button secondary small" data-action="catalog-page" data-page="${state.catalogView.page + 1}" ${state.catalogView.page >= pages - 1 ? "disabled" : ""}>Siguiente ${uiIcon("arrow")}</button></div>` : ""}`);
  }

  function renderSources(content) {
    const ref = state.referenceAssets || {}; const coverage = ref.skillCoverage || {}; const heroCoverage = ref.heroCoverage || {};
    const slateCoverage = ref.slateCoverage || {}; const memoryCoverage = ref.heroMemoryCoverage || {};
    setContent(`<section class="page-heading"><div><span class="eyebrow">PROCEDENCIA Y LICENCIAS</span><h1>Recursos con trazabilidad</h1><p>La web funciona sin depender de CDN. El arte se copia localmente desde la referencia indicada.</p></div><a class="button secondary" href="https://github.com/TomSelleck09/TLI-Dummy-Lab" target="_blank" rel="noopener">Abrir referencia ${uiIcon("arrow")}</a></section><div class="source-grid"><section class="inspector-panel"><span class="eyebrow">REFERENCIA</span><h2>TomSelleck09/TLI-Dummy-Lab</h2><p>Commit importado: <code>${esc(ref.source && ref.source.commit || "no registrado")}</code></p><p>${esc(ref.source && ref.source.artworkNote || "Los nombres, datos y arte del juego pertenecen a sus propietarios.")}</p><p>El código de la referencia declara MIT. Esto no convierte el arte o los datos del juego en MIT.</p></section><section class="inspector-panel"><span class="eyebrow">INVENTARIO LOCAL</span><h2>${fmt(list(ref.files).length)} archivos</h2><dl class="stat-list"><div><dt>Skills y soportes resueltos</dt><dd>${esc(coverage.resolved || "—")} / ${esc(coverage.total || "—")}</dd></div><div><dt>Traits con retrato</dt><dd>${esc(heroCoverage.resolved || "—")} / ${esc(heroCoverage.total || "—")}</dd></div><div><dt>Árboles emparejados</dt><dd>${esc(Object.keys(ref.trees || {}).length)} / 30</dd></div><div><dt>Slates con recurso local</dt><dd>${esc(slateCoverage.resolved || 0)} / ${esc(slateCoverage.total || 0)} · ${esc(slateCoverage.exact || 0)} exactos / ${esc(slateCoverage.fallback || 0)} fallbacks</dd></div><div><dt>Ambigüedades de slate</dt><dd>${esc(slateCoverage.ambiguous || 0)} sin elegir icono individual</dd></div><div><dt>Memorias con arte local</dt><dd>${esc(memoryCoverage.resolved || 0)} / ${esc(memoryCoverage.total || 0)}</dd></div></dl></section><section class="inspector-panel"><span class="eyebrow">REPRODUCIBLE</span><h2>Importar de nuevo</h2><p>Clona la referencia y ejecuta el importador desde la raíz del repositorio:</p><pre class="reference-json">node scripts/import_reference_assets.mjs /ruta/a/TLI-Dummy-Lab
python3 scripts/sync_data.py</pre><p class="muted">Las capturas grandes de slates no se copian. Los iconos y catálogos necesarios sí se incluyen.</p></section></div><div class="detail-note">${uiIcon("info")} Esta es una herramienta fan-made no oficial. No se afirma ninguna licencia sobre el arte del juego. Los fallback de pool/tipo se identifican en cada ficha y no se presentan como iconos individuales exactos.</div>`);
  }

  function generateBuild() {
    const briefNode = $("#designer-brief"); if (briefNode) state.designer.brief = briefNode.value;
    try {
      const proposal = window.TLI_Designer.generate(state.catalog, { brief: state.designer.brief, goal: state.designer.goal, heroId: state.designer.heroId, level: state.designer.level, salt: Date.now() });
      const saved = state.store.save(proposal, { force: true, preserveReadOnly: true });
      state.inspectorBuild = saved; state.inspectorTab = "summary"; state.inspectorTree = list(saved.talents.trees)[0] && list(saved.talents.trees)[0].id;
      toast("Propuesta montada y guardada en tu biblioteca.", "success"); navigate(`inspector/${saved.id}`);
    } catch (error) { toast(error.message, "error"); }
  }
  function exportBuild(build) {
    if (!build) return; const blob = new Blob([state.store.export(build)], { type: "application/json" }); const url = URL.createObjectURL(blob); const link = document.createElement("a"); link.href = url; link.download = `${M.slug(build.name) || "build"}.json`; document.body.appendChild(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000); toast("JSON exportado.", "success");
  }
  function shareBuild(build) {
    if (!build) return; try { const code = state.store.shareCode(build); const url = `${location.origin}${location.pathname}#/inspector/shared?code=${encodeURIComponent(code)}`; openModal("Compartir build", `<p class="modal-intro">El enlace contiene una copia autocontenida y se abre en solo lectura.</p><label class="field-label">URL de compartición<input id="share-url" class="code-input" readonly value="${esc(url)}"></label><div class="detail-note">${uiIcon("info")} No requiere cuenta ni servidor.</div>`, { wide: true, footer: `<button class="button ghost" data-action="close-modal">Cerrar</button><button class="button primary" data-action="copy-share">${uiIcon("copy")} Copiar enlace</button>` }); setTimeout(() => { const input = $("#share-url"); if (input) input.select(); }, 0); } catch (error) { toast(error.message, "error"); }
  }
  function copyShare() { const input = $("#share-url"); if (!input) return; input.select(); const done = () => toast("Enlace copiado.", "success"); if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(input.value).then(done).catch(() => { document.execCommand("copy"); done(); }); else { document.execCommand("copy"); done(); } }

  function bindEvents() {
    if (bindEvents.bound) return; bindEvents.bound = true;
    window.addEventListener("hashchange", () => { readSharedCode(); render(); });
    document.addEventListener("click", event => {
      const routeButton = event.target.closest("[data-route]"); if (routeButton) { event.preventDefault(); navigate(routeButton.dataset.route); return; }
      const actionButton = event.target.closest("[data-action]"); if (actionButton) { event.preventDefault(); handleAction(actionButton.dataset.action, actionButton, event); }
    });
    document.addEventListener("change", event => {
      const target = event.target;
      if (target.matches("[data-designer-goal]")) state.designer.goal = target.value;
      else if (target.matches("[data-designer-hero]")) state.designer.heroId = target.value;
      else if (target.matches("[data-designer-level]")) state.designer.level = Number(target.value) || 60;
      else if (target.matches("[data-catalog-filter]")) { state.catalogView.filter = target.value; state.catalogView.page = 0; render(); }
    });
    let inputTimer; document.addEventListener("input", event => {
      const target = event.target;
      if (target.matches("[data-designer-brief]")) state.designer.brief = target.value;
      else if (target.matches("[data-designer-level]")) state.designer.level = Number(target.value) || 60;
      else { clearTimeout(inputTimer); inputTimer = setTimeout(() => { if (target.matches("[data-library-search]")) { state.library.q = target.value; render(); restoreFocus("[data-library-search]"); } else if (target.matches("[data-catalog-search]")) { state.catalogView.q = target.value; state.catalogView.page = 0; render(); restoreFocus("[data-catalog-search]"); } }, 140); }
    });
    document.addEventListener("keydown", event => { if ((event.key === "Enter" || event.key === " ") && event.target.matches("[data-action][role='button']")) { event.preventDefault(); event.target.dispatchEvent(new MouseEvent("click", { bubbles: true })); } if (event.key === "Escape" && state.modal) closeModal(); });
    document.addEventListener("pointerdown", event => { const viewport = event.target.closest(".talent-viewport"); if (!viewport || event.target.closest("[data-action]")) return; const content = $(".talent-zoom-content", viewport); state.drag = { viewport, content, x: event.clientX, y: event.clientY, startX: state.talentView.x, startY: state.talentView.y }; viewport.setPointerCapture(event.pointerId); });
    document.addEventListener("pointermove", event => { if (!state.drag) return; state.talentView.x = state.drag.startX + event.clientX - state.drag.x; state.talentView.y = state.drag.startY + event.clientY - state.drag.y; if (state.drag.content) state.drag.content.style.transform = `translate(${state.talentView.x}px, ${state.talentView.y}px) scale(${state.talentView.scale})`; });
    document.addEventListener("pointerup", () => { state.drag = null; });
    const modalRoot = $("#modal-root"); if (modalRoot) modalRoot.addEventListener("click", event => { if (event.target.matches("[data-backdrop]")) closeModal(); });
  }
  function restoreFocus(selector) { const node = $(selector); if (node) { node.focus(); if (node.tagName === "INPUT" && node.setSelectionRange) { try { node.setSelectionRange(node.value.length, node.value.length); } catch (error) { /* noop */ } } } }

  function handleAction(action, element) {
    if (window.TLI_Inspector && window.TLI_Inspector.handleAction && window.TLI_Inspector.handleAction(action, element)) return;
    if (action === "retry") { render(); return; }
    if (action === "close-modal") { closeModal(); return; }
    if (action === "new-design" || action === "focus-brief") { if (action === "focus-brief") { navigate("designer"); setTimeout(() => { const brief = $("#designer-brief"); if (brief) { brief.focus(); $("#designer-workbench").scrollIntoView({ behavior: "smooth", block: "center" }); } }, 0); } else navigate("designer"); return; }
    if (action === "generate-build") { generateBuild(); return; }
    if (action === "inspect-build") { navigate(`inspector/${element.dataset.id}`); return; }
    if (action === "export-build") { const build = element.dataset.id === "shared" ? state.shared : element.dataset.id ? state.store.get(element.dataset.id) : state.inspectorBuild; exportBuild(build); return; }
    if (action === "share-build") { const build = element.dataset.id === "shared" ? state.shared : element.dataset.id ? state.store.get(element.dataset.id) : state.inspectorBuild; shareBuild(build); return; }
    if (action === "copy-share") { copyShare(); return; }
    if (action === "delete-build") { if (confirm("¿Eliminar esta build de la biblioteca local?")) { state.store.remove(element.dataset.id); toast("Build eliminada."); navigate("library"); } return; }
    if (action === "catalog-tab") { state.catalogView.tab = element.dataset.tab; state.catalogView.q = ""; state.catalogView.filter = ""; state.catalogView.page = 0; render(); return; }
    if (action === "catalog-page") { state.catalogView.page = Number(element.dataset.page); render(); return; }
    if (action === "catalog-skill") { const record = list(state.catalog.skills).find(item => item.id === element.dataset.id); if (record) window.TLI_Inspector.openSkillDetail(record, null, true); return; }
    if (action === "catalog-tree") { const record = list(state.catalog.talentTrees).find(item => item.id === element.dataset.id); if (record) window.TLI_Inspector.openTreeDetail(record); return; }
    if (action === "catalog-item") { const record = [...list(state.catalog.equipment.bases), ...list(state.catalog.equipment.legendaries)].find(item => item.id === element.dataset.id); if (record) window.TLI_Inspector.openItemDetail(record, null, true); return; }
    if (action === "catalog-system") {
      const key = element.dataset.key;
      const records = key === "pactspirits" ? state.catalog.pactspirits : key === "divinitySlates" ? state.catalog.slates : key === "memories" ? state.catalog.heroMemories : key === "followers" ? state.catalog.followers : state.catalog.kismets;
      // IDs can repeat for slate effects; use the index in the rendered page
      // when available, or the complete record fields to disambiguate.
      const record = list(records).find(item => {
        if (item.id !== element.dataset.id) return false;
        if (key === "divinitySlates") return item.pool === element.dataset.pool && item.kind === element.dataset.kind && item.effect === element.dataset.effect;
        return true;
      });
      if (record) window.TLI_Inspector.openSystemDetail(key, record); return;
    }
    if (action === "catalog-hero") { const hero = list(state.catalog.heroes).find(item => item.id === element.dataset.id); if (hero) { const trait = list(hero.traits)[0]; window.TLI_Inspector.openTraitDetail(hero.id, trait.id); } return; }
    if (action === "trait-info" && !state.route.startsWith("inspector")) { window.TLI_Inspector.openTraitDetail(element.dataset.heroId, element.dataset.traitId, element.dataset.nodeIndex); return; }
  }

  window.TLI_APP = { state, D, M, esc, fmt, uiIcon, brandMark, assetTag, toast, openModal, closeModal, navigate, render, heroRecord, traitRecord, buildPortrait, skillRecord, treeRecord, itemRecord, slotLabel, systemLabel };
  bootstrap();
})();
