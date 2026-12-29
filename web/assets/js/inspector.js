/* Read-only, game-styled build inspector. */
(function () {
  "use strict";
  window.TLI_Inspector = window.TLI_Inspector || {};
  const A = () => window.TLI_APP;
  const M = () => A().M;
  const state = () => A().state;
  const catalog = () => state().catalog || {};
  const assets = () => state().assets;
  const esc = value => A().esc(value);
  const icon = (name, cls) => A().uiIcon(name, cls);
  const asset = (value, alt, cls) => A().assetTag(value, alt, cls);
  const list = value => Array.isArray(value) ? value : [];
  const num = (value, fallback = null) => M().num(value, fallback);
  const build = () => state().inspectorBuild;
  const modal = (title, body, options) => A().openModal(title, body, options);
  const close = () => A().closeModal();
  const go = path => A().navigate(path);
  const refresh = () => A().render();

  function skillRecord(skill) { return A().skillRecord(skill) || skill; }
  function treeRecord(tree) { return A().treeRecord(tree) || null; }
  function itemRecord(item) { return A().itemRecord(item) || item; }
  function systemRecord(key, item) {
    const keys = { pactspirits: "pactspirits", divinitySlates: "slates", kismets: "kismets", memories: "heroMemories", followers: "followers" };
    const records = list(catalog()[keys[key]] || []);
    if (key === "divinitySlates") {
      const resolved = M().findSlate(catalog(), item, item && item.name);
      // Repeated slate names/IDs are not interchangeable. Return the original
      // partial record so AssetRegistry can report ambiguity instead of guessing.
      return resolved.record || item;
    }
    const matches = records.filter(record => record.id === item.id || record.name === item.name);
    return matches.length === 1 ? matches[0] : item;
  }
  function systemAsset(key, item) {
    if (key === "divinitySlates") return assets().resolveSlate(item);
    return assets().resolveSystem(key === "pactspirits" ? "pactspirits" : key, item);
  }
  function skillLines(record, level) {
    if (!record) return [];
    const selected = list(record.levels).find(item => Number(item.level) === Number(level));
    const source = selected && list(selected.text).length ? selected.text : record.description;
    return list(source).flatMap(value => Array.isArray(value) ? value : [value]).filter(Boolean).map(String);
  }
  function typeLabel(node) {
    if (node.type === 4 || node.type === "legendary") return "Legendary Medium";
    if (node.type === 3 || node.type === "medium") return "Medium Talent";
    return "Micro Talent";
  }
  function nodeTitle(tree, node, core) {
    if (core || !/^Micro Talent$|^Medium Talent$|^Legendary/i.test(node.name || "")) return node.name;
    return `${typeLabel(node)} · ${tree.name} ${Number(node.col) + 1}:${Number(node.row) + 1}`;
  }
  function selectedTreeState() {
    const current = build(); if (!current) return null;
    const trees = list(current.talents.trees);
    return trees.find(tree => tree.id === state().inspectorTree) || trees[0] || null;
  }
  function treeEmblem(tree) { return assets().resolveTree(tree); }

  function header(current) {
    const hero = A().heroRecord(current); const trait = A().traitRecord(current);
    const portrait = A().buildPortrait(current);
    const primary = list(current.skills)[0]; const skill = primary && skillRecord(primary);
    const goal = current.metadata && current.metadata.goal;
    const goalLabel = (window.TLI_Designer && window.TLI_Designer.GOALS.find(item => item.id === goal) || {}).label || "Build inspeccionada";
    return `<section class="inspector-hero">
      <div class="inspector-hero-art">${asset(portrait, current.hero && current.hero.name, "inspector-portrait")}<span class="hero-art-vignette"></span></div>
      <div class="inspector-identity"><span class="eyebrow">INSPECTOR / ${esc(current.gameVersion || "SS14")}</span><h1>${esc(current.name)}</h1><p>${esc(current.hero && current.hero.name || "Héroe no registrado")}${current.trait ? ` · ${esc(current.trait.name)}` : ""}</p><div class="inspector-chips"><span class="data-chip">${esc(goalLabel)}</span><span class="data-chip">Nv. ${esc(current.progress.level || "—")}</span><span class="readonly-chip">SOLO LECTURA</span></div></div>
      <div class="inspector-header-actions"><button class="button secondary" data-action="export-build" data-id="${esc(current.id || "shared")}">${icon("download")} Exportar</button><button class="button secondary" data-action="share-build" data-id="${esc(current.id || "shared")}">${icon("share")} Compartir</button><button class="button primary" data-action="new-design">${icon("plus")} Nueva propuesta</button></div>
      <div class="inspector-loadout">${list(current.skills).slice(0, 5).map((item, index) => { const record = skillRecord(item); return `<button class="loadout-skill" data-action="skill-info" data-index="${index}">${asset(assets().resolveSkill(record), item.name, "loadout-icon")}<span><small>0${index + 1}</small><b>${esc(item.name)}</b></span></button>`; }).join("") || `<span class="muted">Sin habilidades registradas</span>`}</div>
    </section>`;
  }

  function summary(current) {
    const spent = M().talentSpent(current); const gearCount = Object.values(current.equipment.items || {}).filter(Boolean).length + list(current.equipment.unassigned).length;
    const systemCount = Object.values(current.systems || {}).reduce((sum, values) => sum + list(values).length, 0);
    const validation = M().validateBuild(current, catalog());
    return `<div class="inspector-section-heading"><div><span class="eyebrow">01 / DOSSIER</span><h2>La propuesta completa</h2><p>Una lectura visual de la build generada por el diseñador local.</p></div><span class="data-chip">${esc(current.metadata && current.metadata.dataStatus || "propuesta")}</span></div>
      <div class="inspector-kpis"><div><span>PUNTOS</span><b>${spent}<small> / ${esc(current.talents.pointsAvailable == null ? "—" : current.talents.pointsAvailable)}</small></b></div><div><span>HABILIDADES</span><b>${current.skills.length}<small> / 5</small></b></div><div><span>EQUIPO</span><b>${gearCount}<small> piezas</small></b></div><div><span>SISTEMAS</span><b>${systemCount}<small> activos</small></b></div></div>
      <div class="inspector-two-col"><section class="inspector-panel"><div class="panel-heading"><span class="eyebrow">PERSONAJE</span><h3>${esc(current.hero && current.hero.name || "Sin héroe")}</h3></div><div class="trait-summary">${asset(A().buildPortrait(current), current.name, "summary-trait-portrait")}<div><b>${esc(current.trait && current.trait.name || "Trait pendiente")}</b><p>${esc(current.trait && current.trait.mechanics || "No hay mecánica documentada.")}</p></div></div><button class="text-button" data-action="inspector-tab" data-tab="traits">Abrir progresión del trait ${icon("arrow")}</button></section>
      <section class="inspector-panel"><div class="panel-heading"><span class="eyebrow">LECTURA DEL DISEÑADOR</span><h3>Decisiones y límites</h3></div><ul class="assumption-list">${list(current.metadata && current.metadata.assumptions).map(item => `<li>${icon("info")}<span>${esc(item)}</span></li>`).join("") || `<li>${icon("info")}<span>Consulta las fuentes y el estado de cada registro.</span></li>`}</ul>${summaryBenchmark(current)}</section></div>
      ${validation.warnings.length ? `<div class="warning-copy">${icon("alert")} ${validation.warnings.length} advertencia(s) de datos pendientes; revisa el detalle antes de usar la propuesta en el juego.</div>` : ""}`;
  }

  function fmtNum(value) {
    const n = Number(value);
    if (!isFinite(n) || n === 0) return "—";
    const abs = Math.abs(n);
    if (abs >= 1e9) return (n / 1e9).toFixed(2) + "B";
    if (abs >= 1e6) return (n / 1e6).toFixed(2) + "M";
    if (abs >= 1e3) return (n / 1e3).toFixed(2) + "K";
    return String(n);
  }

  function summaryBenchmark(current) {
    const bench = current.stats && current.stats.benchmark;
    const dps = bench && bench.dps;
    const ehp = bench && bench.ehp;
    if ((dps == null || dps === 0) && (ehp == null || ehp === 0)) {
      return `<div class="detail-note">${icon("info")} No hay benchmark de daño calculado para esta build. Abre cada skill para leer sus niveles y efectos publicados.</div>`;
    }
    const fuente = bench && bench.fuente ? `<p class="bench-fuente">${icon("info")} ${esc(bench.fuente)}</p>` : "";
    return `<div class="bench-panel"><div class="panel-heading"><span class="eyebrow">DAMAGE TEÓRICO</span><h3>Benchmark calculado</h3></div><div class="bench-kpis"><div><span>DPS</span><b>${fmtNum(dps)}<small> dps</small></b></div><div><span>EHP</span><b>${fmtNum(ehp)}<small> hp</small></b></div></div>${fuente}</div>`;
  }

  function skillsView(current) {
    return `<div class="inspector-section-heading"><div><span class="eyebrow">02 / LOADOUT</span><h2>Habilidades y soportes</h2><p>Cada icono abre la ficha completa, sus niveles y las conexiones registradas.</p></div><span class="data-chip">${current.skills.length} activas</span></div><div class="inspector-skill-list">${current.skills.length ? current.skills.map((skill, index) => {
      const record = skillRecord(skill);
      return `<article class="inspector-skill-group"><button class="inspector-skill-main" data-action="skill-info" data-index="${index}">${asset(assets().resolveSkill(record), skill.name, "detail-skill-icon")}<div><span class="eyebrow">HABILIDAD ${String(index + 1).padStart(2, "0")} · NV. ${esc(skill.level || "—")}</span><h3>${esc(skill.name)}</h3><div class="tag-row">${list(record && record.tags).slice(0, 6).map(tag => `<span>${esc(tag)}</span>`).join("")}</div></div>${icon("arrow")}</button><div class="inspector-support-chain"><span class="chain-label">CADENA DE SOPORTES</span><div>${list(skill.supports).length ? list(skill.supports).map((support, supportIndex) => `<button class="inspector-support" data-action="support-info" data-index="${index}" data-support-index="${supportIndex}">${asset(assets().resolveSkill(skillRecord(support)), support.name, "skill-icon")}<span><b>${esc(support.name)}</b><small>Nv. ${esc(support.level == null ? "—" : support.level)}</small></span>${icon("info")}</button>`).join("") : `<p class="muted">Sin soportes configurados.</p>`}</div></div></article>`;
    }).join("") : `<div class="empty-state compact">${icon("skill")}<h3>Sin habilidades</h3><p>Esta build no contiene una barra de skills.</p></div>`}</div>`;
  }

  function talentBoard(tree, treeState, current) {
    const nodes = list(tree.nodes); const stateNodes = [...list(treeState && treeState.nodes), ...list(treeState && treeState.coreTalents)];
    const allocated = new Map(stateNodes.map(node => [node.nodeId, node]));
    const positions = new Map(nodes.map((node, index) => {
      const col = node.col == null ? index % 7 : Number(node.col); const row = node.row == null ? Math.floor(index / 7) : Number(node.row);
      return [node.id, { x: 64 + col * 88, y: 54 + row * 78 }];
    }));
    const links = list(tree.links).map(link => { const from = positions.get(link.from); const to = positions.get(link.to); if (!from || !to) return ""; const active = allocated.has(link.from) && allocated.has(link.to); return `<line x1="${from.x}" y1="${from.y}" x2="${to.x}" y2="${to.y}" class="talent-link ${active ? "active" : ""}"></line>`; }).join("");
    const nodeMarkup = nodes.map(node => {
      const position = positions.get(node.id); const selected = allocated.get(node.id); const rank = selected ? num(selected.points, 0) || 0 : 0; const art = assets().resolveTalent(node, tree); const core = false;
      const label = nodeTitle(tree, node, core);
      return `<g class="talent-node ${selected ? "selected" : ""} type-${esc(node.type || "micro")}" transform="translate(${position.x},${position.y})" data-action="node-info" data-tree-id="${esc(tree.id)}" data-node-id="${esc(node.id)}" role="button" tabindex="0" aria-label="${esc(label)}"><title>${esc(label)} · ${esc(list(node.mods).join(" · "))}</title><circle class="node-outline" r="29"></circle><circle class="node-disc" r="25"></circle>${art.src ? `<image href="${esc(art.src)}" x="-21" y="-21" width="42" height="42" preserveAspectRatio="xMidYMid meet"></image>` : `<text class="node-fallback" text-anchor="middle" y="7">${esc(art.fallback)}</text>`}<text class="node-type-dot" text-anchor="middle" y="-34">${node.type === 4 ? "◆" : node.type === 3 ? "●" : "·"}</text>${selected ? `<circle class="rank-badge" cx="22" cy="22" r="11"></circle><text class="rank-text" x="22" y="26" text-anchor="middle">${rank}</text>` : `<circle class="rank-badge empty" cx="22" cy="22" r="10"></circle><text class="rank-text empty" x="22" y="26" text-anchor="middle">0</text>`}</g>`;
    }).join("");
    const maxX = Math.max(620, ...nodes.map(node => (positions.get(node.id).x + 45))); const maxY = Math.max(390, ...nodes.map(node => positions.get(node.id).y + 50));
    const cores = list(tree.coreTalents).map(core => { const selected = allocated.get(core.id); const art = assets().resolveTalent(core, tree); return `<button class="core-talent ${selected ? "selected" : ""}" data-action="node-info" data-tree-id="${esc(tree.id)}" data-node-id="${esc(core.id)}">${asset(art, core.name, "core-icon")}<span><b>${esc(core.name)}</b><small>Req. ${esc(core.requiredPoints == null ? "—" : core.requiredPoints)} pts</small></span><span class="core-state">${selected ? `RANK ${esc(selected.points || 1)}` : "DISPONIBLE"}</span></button>`; }).join("");
    return `<div class="talent-board game-talent-board"><div class="talent-board-top"><span>${icon("tree")} ${esc(tree.name)}</span><span>${nodes.length} nodos · ${list(tree.links).length} conexiones</span></div><svg class="talent-svg" viewBox="0 0 ${maxX} ${maxY}" role="img" aria-label="Árbol ${esc(tree.name)}">${links}${nodeMarkup}</svg><div class="core-talent-section"><div class="subsection-heading"><span>CORE TALENTS</span><small>Seleccionados por la propuesta</small></div><div class="core-talent-grid">${cores || `<p class="muted">No hay core talents registrados.</p>`}</div></div></div>`;
  }

  function talentsView(current) {
    const trees = list(current.talents.trees); const selected = selectedTreeState(); const tree = selected && treeRecord(selected); const spent = M().talentSpent(current);
    if (!trees.length) return `<div class="empty-state">${icon("tree")}<h2>Sin árboles registrados</h2><p>Esta propuesta no tiene una distribución de talentos para inspeccionar.</p></div>`;
    return `<div class="inspector-section-heading"><div><span class="eyebrow">03 / DIVINITY</span><h2>Tablero de talentos</h2><p>Arte, ranks y conexiones del juego. Abre cualquier nodo para leer sus efectos.</p></div><div class="talent-total"><span>PUNTOS INVERTIDOS</span><b>${spent}</b><small>de ${esc(current.talents.pointsAvailable == null ? "—" : current.talents.pointsAvailable)}</small></div></div><div class="talent-inspector-layout"><aside class="talent-tree-rail"><span class="rail-label">ÁRBOLES DE LA BUILD</span>${trees.map(treeState => { const record = treeRecord(treeState); return `<button class="talent-tree-button ${selected && selected.id === treeState.id ? "active" : ""}" data-action="inspector-tree" data-id="${esc(treeState.id)}">${asset(record ? treeEmblem(record) : { src: null, fallback: "T" }, treeState.name, "tree-emblem")}<span><b>${esc(treeState.name)}</b><small>${list(treeState.nodes).length + list(treeState.coreTalents).length} seleccionados</small></span>${icon("arrow")}</button>`; }).join("")}</aside><div class="talent-workspace inspector-canvas"><div class="talent-toolbar"><div><span class="eyebrow">ÁRBOL INSPECCIONADO</span><h3>${esc(tree ? tree.name : selected.name)}</h3></div><div class="zoom-controls"><button class="icon-button" data-action="zoom-out" aria-label="Alejar">−</button><span>${Math.round(state().talentView.scale * 100)}%</span><button class="icon-button" data-action="zoom-in" aria-label="Ampliar">+</button><button class="button ghost small" data-action="zoom-reset">${icon("zoom")} Reiniciar</button></div></div><div class="talent-viewport"><div class="talent-zoom-content" style="transform:translate(${state().talentView.x}px,${state().talentView.y}px) scale(${state().talentView.scale})">${tree ? talentBoard(tree, selected, current) : `<div class="empty-state compact">${icon("alert")}<h3>Árbol no encontrado en el catálogo</h3><p>${esc(selected.name)}</p></div>`}</div></div><p class="canvas-hint">${icon("info")} Arrastra el lienzo para explorarlo. Los ranks mostrados son los guardados en la propuesta.</p></div></div>`;
  }

  function equipmentView(current) {
    const slots = list(current.equipment.slots); const items = current.equipment.items || {}; const unassigned = list(current.equipment.unassigned);
    return `<div class="inspector-section-heading"><div><span class="eyebrow">04 / EQUIPAMIENTO</span><h2>La ficha, pieza a pieza</h2><p>Abre cada espacio para revisar implícitos y rangos de afijos del catálogo.</p></div><span class="data-chip">${Object.values(items).filter(Boolean).length + unassigned.length} piezas</span></div><div class="inspector-equipment-grid">${slots.map(slot => { const item = items[slot.id]; const record = item && itemRecord(item); const resolved = item ? assets().resolveItem(item, record) : { src: null, fallback: "+" }; return `<button class="gear-slot ${item ? "filled" : "empty"} rarity-${item ? esc(item.rarity || "base") : "empty"}" data-action="${item ? "item-info" : "inspect-empty-slot"}" data-slot="${esc(slot.id)}"><span class="slot-label">${esc(A().slotLabel(current, slot.id))}</span>${item ? `<span class="item-visual rarity-${esc(item.rarity || "base")}">${resolved.src ? `<img src="${esc(resolved.src)}" alt="${esc(item.name)}" loading="lazy">` : ""}<span>${esc(resolved.fallback || "EQ")}</span></span><span class="gear-item-copy"><b>${esc(item.name)}</b><small>${esc(item.type)} · ${list(item.affixes).length} afijos</small></span>${icon("search")}` : `<span class="empty-slot-glyph">${icon("gear")}</span><span class="gear-item-copy"><b>Espacio vacío</b><small>Sin objeto equipado</small></span>`}</button>`; }).join("")}</div>${unassigned.length ? `<div class="unassigned-gear"><div class="subsection-heading"><h3>Piezas sin clasificar</h3></div><div class="unassigned-grid">${unassigned.map((item, index) => `<button class="gear-slot filled" data-action="item-info" data-slot="unassigned" data-index="${index}"><span class="item-visual"><span>${esc(item.name.slice(0, 2))}</span></span><span class="gear-item-copy"><b>${esc(item.name)}</b><small>${esc(item.dataStatus)}</small></span></button>`).join("")}</div></div>` : ""}`;
  }

  function systemsView(current) {
    const labels = { pactspirits: "Pactspirits", divinitySlates: "Divinity Slates", kismets: "Kismets", memories: "Hero Memories", followers: "Followers" };
    return `<div class="inspector-section-heading"><div><span class="eyebrow">05 / CAPAS DEL PERSONAJE</span><h2>Sistemas complementarios</h2><p>Cada carta muestra su icono local y la configuración guardada en la build.</p></div></div><div class="inspector-system-grid">${M().SYSTEM_KEYS.map(key => { const values = list(current.systems[key]); return `<section class="inspector-system-section"><header><span class="system-icon">${icon(key === "pactspirits" ? "flame" : "shield")}</span><div><h3>${esc(labels[key])}</h3><p>${values.length} elementos</p></div></header><div class="selected-system-list">${values.length ? values.map((item, index) => { const record = systemRecord(key, item); const resolved = systemAsset(key, record); return `<button class="selected-system-row" data-action="system-info" data-key="${key}" data-index="${index}">${asset(resolved, item.name, "system-icon-image")}<span><b>${esc(item.name)}</b><small>${esc(item.config || item.rawName || "Sin configuración")}</small></span>${icon("arrow")}</button>`; }).join("") : `<p class="muted">No configurado en esta build.</p>`}</div></section>`; }).join("")}</div>`;
  }

  function traitsView(current) {
    const hero = A().heroRecord(current); const selectedTrait = A().traitRecord(current);
    if (!hero) return `<div class="empty-state">${icon("shield")}<h2>Sin héroe registrado</h2><p>No hay progresión de traits que inspeccionar.</p></div>`;
    return `<div class="inspector-section-heading"><div><span class="eyebrow">06 / TRAITS Y PASIVAS</span><h2>Progresión del personaje</h2><p>Los iconos de cada nodo de trait están importados localmente desde la referencia.</p></div><span class="data-chip">${esc(hero.name)}</span></div><div class="trait-inspector-grid">${list(hero.traits).map(trait => { const active = selectedTrait && selectedTrait.id === trait.id; return `<section class="trait-inspector-card ${active ? "selected" : ""}"><button class="trait-card-heading" data-action="trait-info" data-hero-id="${esc(hero.id)}" data-trait-id="${esc(trait.id)}">${asset(A().buildPortrait({ hero: current.hero, trait }), trait.name, "trait-portrait")}<span><span class="eyebrow">${active ? "TRAIT ACTIVO" : "TRAIT"}</span><h3>${esc(trait.name)}</h3><p>${esc(trait.mechanics || "Sin mecánica documentada")}</p></span>${icon("arrow")}</button><div class="trait-node-strip">${list(trait.nodes).map((node, index) => { const resolved = assets().resolveTrait(node, hero, trait); return `<button class="trait-node" data-action="trait-info" data-hero-id="${esc(hero.id)}" data-trait-id="${esc(trait.id)}" data-node-index="${index}">${asset(resolved, node.name, "trait-node-icon")}<span><b>${esc(node.name)}</b><small>Nv. ${esc(node.requiredLevel || "—")}</small></span></button>`; }).join("")}</div></section>`; }).join("")}</div>`;
  }

  function dataView(current) {
    const validation = M().validateBuild(current, catalog());
    return `<div class="inspector-section-heading"><div><span class="eyebrow">07 / TRAZABILIDAD</span><h2>Datos y procedencia</h2><p>Los recursos son locales; las referencias remotas no se cargan automáticamente.</p></div></div><div class="inspector-two-col"><section class="inspector-panel"><div class="panel-heading"><span class="eyebrow">ESTADO DE LA PROPUESTA</span><h3>Validación del modelo</h3></div><dl class="stat-list"><div><dt>Esquema</dt><dd>v${esc(current.schemaVersion)}</dd></div><div><dt>Temporada</dt><dd>${esc(current.gameVersion)}</dd></div><div><dt>Errores</dt><dd>${validation.errors.length}</dd></div><div><dt>Advertencias</dt><dd>${validation.warnings.length}</dd></div></dl>${validation.errors.length ? `<div class="warning-copy">${validation.errors.map(esc).join(" ")}</div>` : ""}${validation.warnings.length ? `<div class="inline-note">${validation.warnings.map(esc).join(" ")}</div>` : ""}</section><section class="inspector-panel"><div class="panel-heading"><span class="eyebrow">FUENTES</span><h3>De dónde salen los datos</h3></div><p class="muted">${esc(current.dataVersion || "Snapshot de comunidad")}</p><div class="source-links"><a href="https://github.com/TomSelleck09/TLI-Dummy-Lab" target="_blank" rel="noopener">TLI-Dummy-Lab · referencia de arte y catálogos ${icon("arrow")}</a><button class="text-button" data-route="sources">Ver fuentes y licencias ${icon("arrow")}</button></div><div class="detail-note">${icon("info")} El código de la referencia es MIT; los nombres, datos y arte del juego pertenecen a sus propietarios.</div></section></div>`;
  }

  function render(content, current) {
    state().inspectorBuild = current;
    const tabs = [["summary", "Resumen", "info"], ["skills", "Habilidades", "skill"], ["talents", "Talentos", "tree"], ["equipment", "Equipamiento", "gear"], ["systems", "Sistemas", "shield"], ["traits", "Traits", "flame"], ["data", "Datos", "search"]];
    const body = state().inspectorTab === "skills" ? skillsView(current) : state().inspectorTab === "talents" ? talentsView(current) : state().inspectorTab === "equipment" ? equipmentView(current) : state().inspectorTab === "systems" ? systemsView(current) : state().inspectorTab === "traits" ? traitsView(current) : state().inspectorTab === "data" ? dataView(current) : summary(current);
    content.innerHTML = `<div class="inspector-page">${header(current)}<nav class="inspector-tabs">${tabs.map(([id, label, glyph]) => `<button class="${state().inspectorTab === id ? "active" : ""}" data-action="inspector-tab" data-tab="${id}">${icon(glyph)} ${label}</button>`).join("")}</nav><main class="inspector-tab-content">${body}</main></div>`;
  }

  function openSkillDetail(record, skill, readOnly = true) {
    if (!record) return;
    const current = build(); const selectedLevel = skill && skill.level != null ? skill.level : list(record.levels)[0] && list(record.levels)[0].level;
    const lines = skillLines(record, selectedLevel); const stats = Object.entries(record.stats || {});
    modal(record.name, `<div class="skill-detail-hero">${asset(assets().resolveSkill(record), record.name, "detail-skill-icon")}<div><span class="eyebrow">${esc(String(record.category || "skill").toUpperCase())} · ${esc(record.season || catalog().season || "SS14")}</span><h3>${esc(record.name)}</h3><div class="tag-row">${list(record.tags).map(tag => `<span>${esc(tag)}</span>`).join("")}</div></div></div><div class="detail-meta"><span>Nivel inspeccionado</span><b>${esc(selectedLevel == null ? "No registrado" : selectedLevel)}</b></div><div class="detail-columns"><section><h4>Descripción y efectos</h4><div class="effect-list">${lines.length ? lines.map(line => `<p>${esc(line)}</p>`).join("") : `<p class="muted">La fuente no tiene texto para este nivel.</p>`}</div></section><section><h4>Estadísticas publicadas</h4>${stats.length ? `<dl class="stat-list">${stats.map(([key, value]) => `<div><dt>${esc(key)}</dt><dd>${esc(value)}</dd></div>`).join("")}</dl>` : `<p class="muted">No hay estadísticas estructuradas.</p>`}${record.restriction ? `<div class="warning-copy">${icon("alert")} ${esc(record.restriction)}</div>` : ""}</section></div>${list(record.levels).length ? `<section class="detail-section"><h4>Todos los niveles registrados</h4><div class="level-accordion">${list(record.levels).map(level => `<details ${Number(level.level) === Number(selectedLevel) ? "open" : ""}><summary>Nivel ${esc(level.level)}</summary><div class="effect-list">${list(level.text).map(line => `<p>${esc(line)}</p>`).join("") || `<p class="muted">Sin texto de nivel.</p>`}</div></details>`).join("")}</div></section>` : ""}<div class="detail-note">${icon("info")} ${record.category === "support" ? "La compatibilidad con otras combinaciones no resuelta no se inventa." : "La ficha muestra los datos publicados en el catálogo, no un cálculo de daño."}</div>`, { wide: true, footer: `<button class="button secondary" data-action="close-modal">Cerrar</button>` });
  }

  function openNodeDetail(treeId, nodeId, current, treeOverride) {
    const currentBuild = current || build(); const treeState = currentBuild && list(currentBuild.talents.trees).find(tree => tree.id === treeId); const tree = treeOverride || (treeState && treeRecord(treeState)) || treeRecord({ id: treeId, name: treeId });
    const node = tree && [...list(tree.nodes), ...list(tree.coreTalents)].find(item => item.id === nodeId); if (!tree || !node) return;
    const core = list(tree.coreTalents).some(item => item.id === nodeId); const stateNode = treeState && [...list(treeState.nodes), ...list(treeState.coreTalents)].find(item => item.nodeId === nodeId); const art = assets().resolveTalent(node, tree); const connections = list(tree.links).filter(link => link.to === nodeId).length;
    modal(nodeTitle(tree, node, core), `<div class="node-detail-type"><span class="eyebrow">${core ? "CORE TALENT" : typeLabel(node).toUpperCase()}</span><span class="data-chip">${esc(tree.name)}</span></div><div class="node-detail-art">${asset(art, node.name, "node-detail-image")}<div><h3>${esc(node.name)}</h3><p>${esc(node.id)}</p></div></div><div class="effect-list">${list(node.mods).map(line => `<p>${esc(line)}</p>`).join("") || `<p class="muted">No hay efectos registrados.</p>`}</div>${list(node.prophecyMods).length ? `<div class="warning-copy"><b>Efectos profecía:</b>${list(node.prophecyMods).map(line => `<p>${esc(line)}</p>`).join("")}</div>` : ""}<dl class="stat-list"><div><dt>Rank en la propuesta</dt><dd>${stateNode ? esc(stateNode.points == null ? "No registrado" : stateNode.points) : "0"}</dd></div><div><dt>Máximo</dt><dd>${core ? "Core talent" : esc(node.maxPoints == null ? "No registrado" : node.maxPoints)}</dd></div><div><dt>Requisito de árbol</dt><dd>${esc(node.requiredPoints == null ? "No registrado" : node.requiredPoints)}</dd></div><div><dt>Conexiones entrantes</dt><dd>${connections}</dd></div></dl><div class="detail-note">${icon("info")} ${esc(art.referenceNote || "No hay arte exacto en la referencia; no se sustituye por un icono genérico.")}</div>`, { wide: true, footer: `<button class="button secondary" data-action="close-modal">Cerrar</button>` });
  }

  function openTreeDetail(record) {
    if (!record) return; const empty = { id: record.id, name: record.name, nodes: [], coreTalents: [] };
    modal(record.name, `<div class="detail-note">${icon("info")} Vista del catálogo, sin puntos asignados.</div>${talentBoard(record, empty, null)}`, { wide: true });
  }

  function openItemDetail(record, item, readOnly = true, options = {}) {
    const value = item || record; if (!value) return; const resolved = assets().resolveItem(value, record);
    modal(value.name || record.name, `<div class="detail-hero">${asset(resolved, value.name, "detail-item-icon")}<div><span class="eyebrow">${esc(String(value.slot || record.slot || "EQUIPAMIENTO").toUpperCase())} · ${esc(String(value.rarity || record.rarity || "base").toUpperCase())}</span><h3>${esc(value.name)}</h3><p>${esc(value.type || record.type || "")}</p></div></div><div class="detail-columns"><section><h4>Implícitos</h4><div class="effect-list">${list(value.implicit || record.implicit).map(line => `<p>${esc(line)}</p>`).join("") || `<p class="muted">Sin implícitos registrados.</p>`}</div></section><section><h4>Afijos de catálogo</h4><div class="effect-list">${list(value.affixes || record.affixes).map(affix => `<p>${esc(typeof affix === "string" ? affix : affix.text)}</p>`).join("") || `<p class="muted">Sin afijos registrados.</p>`}</div></section></div><div class="detail-note">${icon("info")} Los rangos son de catálogo; no se presentan como rolls equipados ni como crafteos realizados.</div>`, { wide: true, footer: `<button class="button secondary" data-action="close-modal">Cerrar</button>` });
  }

  function openSystemDetail(key, item) {
    const record = systemRecord(key, item); if (!record) return; const resolved = systemAsset(key, record);
    const effects = record.effect ? [record.effect] : record.description || record.lines || record.affixes || record.levels || [];
    modal(item.name || record.name, `<div class="detail-hero">${asset(resolved, item.name, "detail-item-icon")}<div><span class="eyebrow">${esc(A().systemLabel(key).toUpperCase())}</span><h3>${esc(item.name || record.name)}</h3><p>${esc(record.pool || record.style || record.kind || "")}</p></div></div><div class="effect-list">${list(effects).flatMap(value => Array.isArray(value) ? value : [value]).map(line => `<p>${esc(typeof line === "object" ? line.text || JSON.stringify(line) : line)}</p>`).join("") || `<p class="muted">No hay texto adicional registrado.</p>`}</div><div class="detail-note">${icon("info")} ${esc(resolved.referenceNote || "Recurso local con procedencia registrada.")}${resolved.isFallback ? " Es un fallback de pool/tipo, no un icono individual exacto." : ""}</div><div class="detail-note">${icon("info")} Configuración guardada: ${esc(item.config || item.rawName || "sin datos")}.</div>`, { wide: true, footer: `<button class="button secondary" data-action="close-modal">Cerrar</button>` });
  }

  function openTraitDetail(heroId, traitId, nodeIndex) {
    const hero = list(catalog().heroes).find(item => item.id === heroId || item.name === heroId); const trait = hero && list(hero.traits).find(item => item.id === traitId || item.name === traitId); if (!hero || !trait) return;
    const nodes = list(trait.nodes); const selected = nodeIndex == null ? null : nodes[Number(nodeIndex)];
    modal(`${hero.name} · ${trait.name}`, `<div class="detail-hero">${asset(A().buildPortrait({ hero: { id: hero.id, name: hero.name, shortName: hero.shortName }, trait }), trait.name, "detail-portrait")}<div><span class="eyebrow">TRAIT · ${esc(hero.name.toUpperCase())}</span><h3>${esc(trait.name)}</h3><p>${esc(trait.mechanics || "")}</p></div></div><div class="trait-detail-nodes">${nodes.map((node, index) => { const resolved = assets().resolveTrait(node, hero, trait); return `<details ${selected && selected.id === node.id ? "open" : ""}><summary><span>${asset(resolved, node.name, "trait-node-icon")}<b>${esc(node.name)}</b><small>Nv. ${esc(node.requiredLevel || "—")}</small></span>${icon("arrow")}</summary><div class="effect-list">${list(node.levels).map(level => `<div><h4>Nivel ${esc(level.level)}</h4>${list(level.text).map(line => `<p>${esc(line)}</p>`).join("")}</div>`).join("") || `<p class="muted">Sin niveles registrados.</p>`}</div></details>`; }).join("")}</div>`, { wide: true, footer: `<button class="button secondary" data-action="close-modal">Cerrar</button>` });
  }

  function handleAction(action, element) {
    const current = build();
    if (action === "inspector-tab") { state().inspectorTab = element.dataset.tab; refresh(); return true; }
    if (action === "inspector-tree") { state().inspectorTree = element.dataset.id; state().talentView = { scale: 1, x: 0, y: 0 }; refresh(); return true; }
    if (action === "node-info") { const tree = list(catalog().talentTrees).find(item => item.id === element.dataset.treeId); openNodeDetail(element.dataset.treeId, element.dataset.nodeId, current, tree); return true; }
    if (action === "skill-info" || action === "support-info") { const skill = current && current.skills[Number(element.dataset.index)]; if (!skill) return true; const target = action === "support-info" ? list(skill.supports)[Number(element.dataset.supportIndex)] : skill; openSkillDetail(skillRecord(target), target, true); return true; }
    if (action === "item-info") { let item; if (element.dataset.slot === "unassigned") item = list(current && current.equipment.unassigned)[Number(element.dataset.index)]; else item = current && current.equipment.items[element.dataset.slot]; if (item) openItemDetail(itemRecord(item), item, true); return true; }
    if (action === "system-info") { const values = current && current.systems[element.dataset.key]; const item = values && values[Number(element.dataset.index)]; if (item) openSystemDetail(element.dataset.key, item); return true; }
    if (action === "trait-info") { openTraitDetail(element.dataset.heroId, element.dataset.traitId, element.dataset.nodeIndex); return true; }
    if (action === "zoom-in" || action === "zoom-out") { state().talentView.scale = Math.max(.55, Math.min(1.8, state().talentView.scale + (action === "zoom-in" ? .15 : -.15))); refresh(); return true; }
    if (action === "zoom-reset") { state().talentView = { scale: 1, x: 0, y: 0 }; refresh(); return true; }
    if (action === "inspect-empty-slot") { A().toast("Este espacio está vacío en la propuesta.", "info"); return true; }
    return false;
  }

  Object.assign(window.TLI_Inspector, { render, handleAction, openSkillDetail, openTreeDetail, openNodeDetail, openItemDetail, openSystemDetail, openTraitDetail, talentBoard });
})();
