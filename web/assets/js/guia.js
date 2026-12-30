// Guia TLI — Rehan Berserker SS14. Renderizador de guia (diseño tablero talentos SVG).
(function () {
  "use strict";
  function el(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }
  function list(v) { return Array.isArray(v) ? v : (v ? [v] : []); }

  function fmtNum(n) {
    n = Number(n); if (!isFinite(n) || n === 0) return "—";
    const a = Math.abs(n);
    if (a >= 1e12) return (n / 1e12).toFixed(2) + "T";
    if (a >= 1e9) return (n / 1e9).toFixed(2) + "B";
    if (a >= 1e6) return (n / 1e6).toFixed(2) + "M";
    if (a >= 1e3) return (n / 1e3).toFixed(1) + "K";
    return String(n);
  }

  // Estado de UI
  const state = { stage: 0 };
  // stageRanks: mapa shortId -> rank para la etapa seleccionada (refresco en render)
  let stageRanks = {};

  // Catálogo + assets cargado bajo demanda (web/assets/data/*)
  let CATALOG = null;
  let CATALOG_LOADED = false;
  let CATALOG_ERROR = null;
  let ASSET_REGISTRY = null;

  function fetchJson(url) {
    return fetch(url).then(r => { if (!r.ok) throw new Error(url + " no disponible"); return r.json(); });
  }

  function loadCatalog() {
    if (CATALOG_LOADED) return Promise.resolve(CATALOG);
    return Promise.all([
      fetchJson("assets/data/lab_catalog.json"),
      fetchJson("assets/data/asset_manifest.json").catch(() => ({})),
      fetchJson("assets/data/reference_assets.json").catch(() => ({}))
    ]).then(([cat, manifest, refAssets]) => {
      CATALOG = cat;
      // AssetRegistry: catalogo + manifesto + iconos legacy + reference assets
      if (window.TLI_Assets && window.TLI_Assets.AssetRegistry) {
        ASSET_REGISTRY = new window.TLI_Assets.AssetRegistry(cat, manifest, {}, refAssets);
      }
      CATALOG_LOADED = true;
      return cat;
    }).catch(e => { CATALOG_ERROR = e.message; CATALOG_LOADED = true; return null; });
  }

  // Resuelve el icono original del juego para un item de equipo
  function itemIcon(item) {
    if (!ASSET_REGISTRY) return null;
    const rec = ASSET_REGISTRY.resolveItem(item);
    return rec && rec.src ? rec.src : null;
  }
  // Resuelve icono de core talent
  function coreIcon(core, tree) {
    if (!ASSET_REGISTRY) return null;
    const rec = ASSET_REGISTRY.resolveTalent(core, tree);
    return rec && rec.src ? rec.src : null;
  }
  function treesByName() {
    const map = {};
    if (CATALOG && CATALOG.talentTrees) {
      CATALOG.talentTrees.forEach(t => { map[t.name] = t; map[t.id] = t; });
    }
    return map;
  }

  function build() {
    const data = window.TLI_DATA || {};
    const builds = list(data.builds && data.builds.builds);
    return builds.find(x => x.id === "rehan_berserker_ss14_guia") || builds[builds.length - 1] || null;
  }

  // ===== Nav =====
  function renderNav(b) {
    const items = [
      ["resumen", "Resumen"],
      ["skills", "Skills"],
      ["talentos", "Talentos"],
      ["equipo", "Equipo"],
      ["sistemas", "Mascotas y Sistemas"],
      ["progreso", "Progresión 0→Endgame"],
      ["datos", "Datos"]
    ];
    el("nav").innerHTML =
      `<div class="brand">Rehan Berserker<small>Guía Definitiva · ${esc(b.gameVersion || "SS14")}</small></div>` +
      `<ul>${items.map(([id, label]) => `<li><a href="#${id}" data-nav="${id}">${label}</a></li>`).join("")}</ul>`;
  }

  function renderHero(b) {
    const bench = (b.stats && b.stats.benchmark) || {};
    const hero = b.hero || {};
    const trait = b.trait || {};
    el("resumen").innerHTML =
      `<div class="eyebrow">GUIA DE JUEGO · ${esc(b.gameVersion || "SS14")}</div>` +
      `<h1>${esc(b.name)}</h1>` +
      `<div class="sub">${esc(b.notes || "")}</div>` +
      `<div>` +
      `<span class="trait"><b>Héroe:</b> ${esc(hero.name || "Rehan")}</span>` +
      `<span class="trait"><b>Trait:</b> ${esc(trait.name || "Seething Silhouette")}</span>` +
      `<span class="trait"><b>Skill principal:</b> ${esc(list(b.skills)[0] ? list(b.skills)[0].name : "—")}</span>` +
      `</div>` +
      `<div class="kpis">` +
      `<div class="kpi"><span>DPS Teórico</span><b>${fmtNum(bench.dps)}</b><small>endgame</small></div>` +
      `<div class="kpi"><span>EHP</span><b>${fmtNum(bench.ehp)}</b><small>defensa sostenible</small></div>` +
      `<div class="kpi"><span>Habilidades</span><b>${list(b.skills).length}</b><small>barra + soportes</small></div>` +
      `<div class="kpi"><span>Equipo</span><b>${Object.values((b.equipment && b.equipment.items) || {}).filter(Boolean).length}</b><small>piezas</small></div>` +
      `</div>`;
  }

  function renderSkills(b) {
    const skills = list(b.skills);
    const slotLabel = ["Barra principal", "Utilidad", "Utilidad", "Utilidad", "Utilidad"];
    const role = (i, s) => i === 0 ? "DAÑO PRINCIPAL" : (s.name.indexOf("Bull") >= 0 ? "BUFF" : (s.name.indexOf("Whirlwind") >= 0 ? "MOVILIDAD / DANO" : "MOVILIDAD"));
    el("skills").innerHTML =
      `<div class="section-head"><span class="num">01</span><h2>Skills y soportes</h2><div class="desc">La skill principal escala con WAPD, Multistrike, Crit y el espíritu de Rehan.</div></div>` +
      `<div class="skill-bar">` +
      skills.map((s, i) => {
        const sups = list(s.supports);
        return `<div class="skill-slot">
          <span class="role">${esc(slotLabel[i] || "Utilidad")} · ${esc(role(i, s))}</span>
          <div class="lvl">Nivel ${esc(s.level || "—")}</div>
          <div class="name">${esc(s.name)}</div>
          ${sups.length ? `<ul class="support-list">${sups.map(sp => `<li><span class="nm">${esc(sp.name)}</span><span class="lv">Nv. ${esc(sp.level || "—")}</span></li>`).join("")}</ul>` : "<p>Sin soportes (utilidad).</p>"}
        </div>`;
      }).join("") +
      `</div>` +
      `<div class="note"><b>Cadena de soportes del Berserking Blade:</b> Added Physical Damage (daño fijo físico), Multistrike (repeticiones), Berserking Blade: Decimate + Rampage (daño por cast), Critical Strike Rating Increase (crit). Con Seething Silhouette, el espíritu de Rehan lanza Berserking Blade contigo → el daño por cast se duplica.</div>`;
  }

  // ===== Tablero de talentos SVG (replica del diseño anterior / TLI Compendium) =====
  function talentBoard(tree, treeState, build, stageRanks) {
    const nodes = list(tree.nodes);
    // estado: nodes + coreTalents seleccionados
    const stateNodes = [...list(treeState && treeState.nodes), ...list(treeState && treeState.coreTalents)];
    const allocated = new Map(stateNodes.map(n => [n.nodeId || n.id, n]));
    const positions = new Map(nodes.map((node, index) => {
      const col = node.col == null ? index % 7 : Number(node.col);
      const row = node.row == null ? Math.floor(index / 7) : Number(node.row);
      return [node.id, { x: 64 + col * 88, y: 54 + row * 78 }];
    }));
    const links = list(tree.links).map(link => {
      const from = positions.get(link.from); const to = positions.get(link.to);
      if (!from || !to) return "";
      const active = allocated.has(link.from) && allocated.has(link.to);
      return `<line x1="${from.x}" y1="${from.y}" x2="${to.x}" y2="${to.y}" class="talent-link ${active ? "active" : ""}"></line>`;
    }).join("");
    const nodeMarkup = nodes.map(node => {
      const position = positions.get(node.id);
      const selected = allocated.get(node.id);
      const rank = selected ? (Number(selected.points) || 0) : 0;
      const typeDot = node.type === 4 ? "◆" : node.type === 3 ? "●" : "·";
      const label = node.name || node.id;
      const mods = list(node.mods).join(" · ");
      // nodo: outline + disc + inicial/fallback + rank badge
      return `<g class="talent-node ${selected ? "selected" : ""} type-${esc(node.type || "micro")}" transform="translate(${position.x},${position.y})" role="button" tabindex="0" aria-label="${esc(label)}">
        <title>${esc(label)} · ${esc(mods)}</title>
        <circle class="node-outline" r="29"></circle>
        <circle class="node-disc" r="25"></circle>
        <text class="node-fallback" text-anchor="middle" y="6">${esc(label.slice(0, 3).toUpperCase())}</text>
        <text class="node-type-dot" text-anchor="middle" y="-34">${typeDot}</text>
        ${selected ? `<circle class="rank-badge" cx="22" cy="22" r="11"></circle><text class="rank-text" x="22" y="26" text-anchor="middle">${rank}</text>`
          : `<circle class="rank-badge empty" cx="22" cy="22" r="10"></circle><text class="rank-text empty" x="22" y="26" text-anchor="middle">0</text>`}
      </g>`;
    }).join("");

    // Core talents como nodos SVG con su rank asignado (puntos visibles en el tablero)
    const coreList = list(tree.coreTalents);
    const coreRowY = Math.max(390, ...nodes.map(n => positions.get(n.id).y + 50)) + 70;
    const coreNodes = coreList.map((core, ci) => {
      const allocatedNow = allocated.get(core.id);
      // rank de la etapa seleccionada (si existe en stageRanks) o el final del build
      const short = String(core.id).split(":core:")[1];
      const rank = (stageRanks && stageRanks[short] != null) ? Number(stageRanks[short]) : (allocatedNow ? (Number(allocatedNow.points) || 0) : 0);
      const selected = allocatedNow || (rank > 0);
      const x = 64 + ci * 92;
      const label = core.name || core.id;
      const mods = list(core.mods).join(" · ");
      const coreImg = coreIcon(core, tree);
      return `<g class="talent-node core-node ${selected ? "selected" : ""} type-4" transform="translate(${x},${coreRowY})" role="button" tabindex="0" aria-label="${esc(label)}">
        <title>${esc(label)} · ${esc(mods)} · ${selected ? "RANK " + rank : "sin puntos"}</title>
        <circle class="node-outline" r="29"></circle>
        <circle class="node-disc" r="25"></circle>
        ${coreImg ? `<image class="core-node-img" href="${esc(coreImg)}" x="-21" y="-21" width="42" height="42" preserveAspectRatio="xMidYMid meet"></image>` : `<text class="node-fallback" text-anchor="middle" y="6">${esc(label.slice(0, 2).toUpperCase())}</text>`}
        <text class="node-type-dot" text-anchor="middle" y="-34">◆</text>
        ${selected ? `<circle class="rank-badge" cx="22" cy="22" r="11"></circle><text class="rank-text" x="22" y="26" text-anchor="middle">${rank}</text>`
          : `<circle class="rank-badge empty" cx="22" cy="22" r="10"></circle><text class="rank-text empty" x="22" y="26" text-anchor="middle">0</text>`}
      </g>`;
    }).join("");
    const coreDivider = coreList.length ? `<line x1="30" y1="${coreRowY - 30}" x2="${64 + coreList.length * 92}" y2="${coreRowY - 30}" class="talent-link" stroke-dasharray="4 4" opacity="0.5"></line>` : "";

    const maxX = Math.max(620, 64 + coreList.length * 92, ...nodes.map(n => positions.get(n.id).x + 45));
    const maxY = coreList.length ? coreRowY + 50 : Math.max(390, ...nodes.map(n => positions.get(n.id).y + 50));
    const cores = list(tree.coreTalents).map(core => {
      const allocatedNow = allocated.get(core.id);
      const short = String(core.id).split(":core:")[1];
      const rank = (stageRanks && stageRanks[short] != null) ? Number(stageRanks[short]) : (allocatedNow ? (Number(allocatedNow.points) || 0) : 0);
      const on = rank > 0;
      return `<div class="core-talent ${on ? "selected" : ""}">
        <div class="core-icon">${esc(core.name.slice(0, 2).toUpperCase())}</div>
        <span><b>${esc(core.name)}</b><small>Req. ${esc(core.requiredPoints == null ? "—" : core.requiredPoints)} pts</small></span>
        <span class="core-state">${on ? `RANK ${esc(rank)}` : "DISPONIBLE"}</span>
      </div>`;
    }).join("");
    return `<div class="talent-board">
      <div class="talent-board-top"><span>▲ ${esc(tree.name)}</span><span class="count">${nodes.length} nodos · ${list(tree.links).length} conexiones · ${coreList.filter(c => (stageRanks && stageRanks[String(c.id).split(":core:")[1]] != null ? Number(stageRanks[String(c.id).split(":core:")[1]]) : (allocated.get(c.id) ? Number(allocated.get(c.id).points) : 0)) > 0).length} cores con puntos</span></div>
      <svg class="talent-svg" viewBox="0 0 ${maxX} ${maxY}" role="img" aria-label="Árbol ${esc(tree.name)}">${links}${nodeMarkup}${coreDivider}${coreNodes}</svg>
      <div class="core-talent-section">
        <div class="subsection-heading">CORE TALENTS<small>Seleccionados por la propuesta · rank = puntos asignados</small></div>
        <div class="core-talent-grid">${cores || `<p class="muted">No hay core talents registrados.</p>`}</div>
      </div>
    </div>`;
  }

  function renderTalents(b, catalog) {
    const trees = list(b.talents && b.talents.trees);
    const tmap = treesByName();
    const spent = list(trees).reduce((sum, t) => sum + list(t.coreTalents).reduce((s, c) => s + (Number(c.points) || 0), 0), 0);
    const levelingPlan = list(b.talents && b.talents.levelingPlan);

    // Mapa final de cores (id -> {tree, name, short}) para encajar el plan
    const coreMeta = new Map();
    list(trees).forEach(t => list(t.coreTalents).forEach(c => {
      const short = String(c.nodeId).split(":core:")[1];
      coreMeta.set(c.nodeId, { tree: t.name, name: c.name, short });
    }));

    // Order de inversión (leveling order): cores en orden del plan
    const order = [];
    if (levelingPlan.length) {
      levelingPlan[0].cores.forEach(c => {
        const meta = coreMeta.get(c.id) || { tree: c.tree, name: c.name };
        order.push(meta);
      });
    } else {
      list(trees).forEach(t => list(t.coreTalents).forEach(c => order.push({ tree: t.name, name: c.name })));
    }

    // Calcular incrementos por etapa (qué puntos se pongan en cada etapa)
    let stagesWithIncrements = [];
    if (levelingPlan.length) {
      let prev = {};
      levelingPlan.forEach((p, i) => {
        const increments = [];
        p.cores.forEach(c => {
          const before = prev[c.short] || 0;
          if (c.rank > before) {
            increments.push({ tree: c.tree, name: c.name, short: c.short, delta: c.rank - before, rank: c.rank });
          }
        });
        prev = {};
        p.cores.forEach(c => { prev[c.short] = c.rank; });
        stagesWithIncrements.push({ plan: p, increments });
      });
    }

    // Refresh stageRanks para el tablero SVG
    if (levelingPlan.length) {
      stageRanks = {};
      levelingPlan[state.stage].cores.forEach(c => { stageRanks[c.short] = c.rank; });
    }

    let boardsHtml = "";
    trees.forEach(t => {
      const rec = tmap[t.name];
      if (rec) {
        boardsHtml += talentBoard(rec, t, b, stageRanks);
      } else {
        boardsHtml += `<div class="card"><h3>${esc(t.name)}</h3><p class="muted">Catálogo de árbol no disponible para renderizar el tablero.</p>
          <ul class="support-list">${list(t.coreTalents).map(c => `<li><span class="nm">${esc(c.name)}</span><span class="lv">RANK ${esc(c.points)}</span></li>`).join("")}</ul></div>`;
      }
    });

    if (levelingPlan.length) {
      // === MATRIZ DE PROGRESO: filas = cores, columnas = etapas ===
      const stageCols = levelingPlan.map(p => p.nivel);
      const matrixRows = levelingPlan[0].cores.map(c => {
        const cells = levelingPlan.map(p => {
          const r = (p.cores.find(x => x.short === c.short) || {}).rank || 0;
          const filled = r; // 0-3
          const cls = filled === 0 ? "m0" : filled === 1 ? "m1" : filled === 2 ? "m2" : "m3";
          return `<td class="mcell ${cls}"><span>${filled || "·"}</span></td>`;
        }).join("");
        return `<tr><td class="core-name"><b>${esc(c.name)}</b><small>${esc(c.tree)}</small></td>${cells}</tr>`;
      }).join("");
      const matrixHead = `<thead><tr><th class="corner">Core talent</th>${stageCols.map(s => `<th>${esc(s)}</th>`).join("")}</tr></thead>`;

      // === TARJETAS POR ETAPA (timeline vertical) ===
      const stageCards = stagesWithIncrements.map((s, i) => {
        const p = s.plan;
        const incHtml = s.increments.length
          ? s.increments.map(inc => `<div class="inc-item"><span class="inc-tree">${esc(inc.tree)}</span><span class="inc-name">${esc(inc.name)}</span><span class="inc-pts">+${inc.delta} pts</span><span class="inc-rank">→ rank ${inc.rank}</span></div>`).join("")
          : `<p class="muted">Sin puntos nuevos esta etapa (se mantienen los anteriores).</p>`;
        // texto copiable de la etapa
        const copyText = s.increments.length
          ? s.increments.map(inc => `${inc.tree}: ${inc.name} = RANK ${inc.rank}`).join("\n")
          : `${p.nivel}: (sin puntos nuevos)`;
        return `<div class="stage-card ${i === state.stage ? "active" : ""}" data-stage="${i}">
          <div class="stage-card-head">
            <span class="stage-lvl">${esc(p.nivel)}</span>
            <span class="stage-fase">${esc(p.fase)}</span>
            <span class="stage-pts">+${p.puntosEstaEtapa} pts · acum ${p.puntosAcumulado}</span>
          </div>
          <div class="stage-card-body">
            <div class="inc-list">${incHtml}</div>
            <div class="stage-card-copy"><button class="copy-btn" data-stage="${i}">📋 Copiar esta etapa</button></div>
          </div>
          <pre class="stage-copy-pre" hidden>${esc(copyText)}</pre>
        </div>`;
      }).join("");

      el("talentos").innerHTML =
        `<div class="section-head"><span class="num">02</span><h2>Progreso de talentos — paso a paso</h2><div class="desc">${esc(b.talents && b.talents.pointsAvailable)} puntos disponibles · ${spent} en cores al final. La matriz muestra el RANK de cada core en cada etapa. Las tarjetas indican qué puntos poner en cada nivel. Nada inventado: el último nivel es el build verificado.</div></div>` +
        `<div class="leveling-section" style="margin-bottom:18px">
          <div class="subsection-heading" style="color:var(--accent);font-size:12px;font-weight:800;letter-spacing:1px;text-transform:uppercase;margin-bottom:8px">CREADO EN EL ARBOL (LEVELING ORDER)</div>
          <div class="leveling-order">${order.map((o, i) => `<div class="leveling-step"><span class="n">${i + 1}</span><span>${esc(o.name)}</span></div>${i < order.length - 1 ? `<span class="leveling-arrow">→</span>` : ""}`).join("")}</div>
        </div>` +
        `<div class="prog-matrix-section">
          <div class="subsection-heading" style="color:var(--accent);font-size:12px;font-weight:800;letter-spacing:1px;text-transform:uppercase;margin-bottom:10px">MATRIZ DE PROGRESO (rank por etapa)</div>
          <div class="prog-matrix-wrap"><table class="prog-matrix">${matrixHead}<tbody>${matrixRows}</tbody></table></div>
          <div class="matrix-legend"><span><i class="m0"></i>sin puntos</span><span><i class="m1"></i>rank 1</span><span><i class="m2"></i>rank 2</span><span><i class="m3"></i>rank 3</span></div>
        </div>` +
        `<div class="prog-stages-section">
          <div class="subsection-heading" style="color:var(--accent);font-size:12px;font-weight:800;letter-spacing:1px;text-transform:uppercase;margin-bottom:10px">PUNTOS POR ETAPA (qué poner en cada nivel)</div>
          <div class="stage-cards">${stageCards}</div>
        </div>` +
        `<div class="subsection-heading" style="color:var(--accent);font-size:12px;font-weight:800;letter-spacing:1px;text-transform:uppercase;margin:22px 0 10px">TABLERO (etapa seleccionada: ${esc(levelingPlan[state.stage].nivel)})</div>` +
        boardsHtml;

      // bind: clic en tarjeta -> selecciona etapa
      Array.from(el("talentos").querySelectorAll(".stage-card")).forEach(card => {
        card.addEventListener("click", e => {
          if (e.target.closest(".copy-btn")) return;
          state.stage = Number(card.getAttribute("data-stage"));
          renderTalents(b, catalog);
        });
      });
      // bind: copy buttons
      Array.from(el("talentos").querySelectorAll(".copy-btn")).forEach(btn => {
        btn.addEventListener("click", () => {
          const i = Number(btn.getAttribute("data-stage"));
          const inc = stagesWithIncrements[i].increments;
          const text = inc.length ? inc.map(x => `${x.tree}: ${x.name} = RANK ${x.rank}`).join("\n") : `${stagesWithIncrements[i].plan.nivel}: (sin puntos nuevos)`;
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(() => { btn.textContent = "✓ Copiado"; setTimeout(() => btn.textContent = "📋 Copiar esta etapa", 1200); });
          } else {
            const ta = document.createElement("textarea"); ta.value = text; document.body.appendChild(ta); ta.select(); try { document.execCommand("copy"); btn.textContent = "✓ Copiado"; setTimeout(() => btn.textContent = "📋 Copiar esta etapa", 1200); } catch(e){} document.body.removeChild(ta); }
        });
      });
    } else {
      el("talentos").innerHTML =
        `<div class="section-head"><span class="num">02</span><h2>Tablero de talentos</h2><div class="desc">${esc(b.talents && b.talents.pointsAvailable)} puntos invertidos · ${spent} en cores.</div></div>` +
        `<div class="leveling-section" style="margin-bottom:18px">
          <div class="subsection-heading" style="color:var(--accent);font-size:12px;font-weight:800;letter-spacing:1px;text-transform:uppercase;margin-bottom:8px">ORDER DE INVERSIÓN (LEVELING ORDER)</div>
          <div class="leveling-order">${order.map((o, i) => `<div class="leveling-step"><span class="n">${i + 1}</span><span>${esc(o.name)}</span></div>${i < order.length - 1 ? `<span class="leveling-arrow">→</span>` : ""}`).join("")}</div>
        </div>` + boardsHtml;
    }
  }

  // Diseño propio por slot (como el compendium): cada pieza se muestra en su
  // slot con diseño visual, rareza, afijos, corrosión y crafteo.
  const SLOT_META = {
    weapon: { label: "Arma", glyph: "⚔", color: "#e0a458" },
    offhand: { label: "Arma secundaria", glyph: "🗡", color: "#c97050" },
    helmet: { label: "Casco", glyph: "🎩", color: "#8ab4d8" },
    chest: { label: "Armadura", glyph: "🛡", color: "#5fb97a" },
    gloves: { label: "Guantes", glyph: "🧤", color: "#d4a05a" },
    boots: { label: "Botas", glyph: "🥾", color: "#b07a5a" },
    belt: { label: "Cinturón", glyph: "🎽", color: "#9a8a7a" },
    ring1: { label: "Anillo 1", glyph: "💍", color: "#c9a0d8" },
    ring2: { label: "Anillo 2", glyph: "💍", color: "#c9a0d8" },
    amulet: { label: "Colgante", glyph: "📿", color: "#d8c090" }
  };
  function renderEquipo(b) {
    const items = (b.equipment && b.equipment.items) || {};
    const slots = list(b.equipment && b.equipment.slots);
    const count = slots.filter(s => items[s]).length;
    el("equipo").innerHTML =
      `<div class="section-head"><span class="num">03</span><h2>Equipo y crafteo</h2><div class="desc">Panel de equipamiento: cada pieza con su diseño propio, rareza, afijos, corrosión y crafteo. Los legendarios son el núcleo del daño.</div></div>` +
      `<div class="gear-panel">` +
      slots.map(s => {
        const it = items[s];
        const meta = SLOT_META[s] || { label: s, glyph: "⬛", color: "#888" };
        if (!it) {
          return `<div class="gear-slot empty">
            <div class="gear-visual" style="border-color:${meta.color}33"><span style="color:${meta.color}">${meta.glyph}</span></div>
            <div class="gear-copy"><b>${esc(meta.label)}</b><small>Espacio vacío</small></div>
          </div>`;
        }
        const rarity = (it.rarity || "rare").toLowerCase();
        const affixes = list(it.affixes || it.mods);
        const icon = itemIcon(it);
        return `<div class="gear-slot filled rarity-${rarity}" style="--slot-color:${meta.color}">
          <div class="gear-visual rarity-${rarity}" style="border-color:${meta.color}">
            ${icon ? `<img class="gear-icon" src="${esc(icon)}" alt="${esc(it.name)}" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.style.display='flex'"><span class="gear-glyph" style="display:none">${meta.glyph}</span>` : `<span class="gear-glyph">${meta.glyph}</span>`}
            <span class="rarity-tag rarity-${rarity}">${esc(it.rarity || "Rare")}</span>
          </div>
          <div class="gear-copy">
            <div class="gear-slot-label">${esc(meta.label)}</div>
            <b>${esc(it.name)}</b>
            <small>${esc(it.type || "")} · ${affixes.length} afijos</small>
            <ul class="affix-list compact">${affixes.map(a => `<li>${esc(a)}</li>`).join("")}</ul>
            <div class="craft-box ${it.corrosion ? "corr" : ""}"><b>Crafteo:</b> ${esc(it.crafting || "")}${it.corrosion ? `<br><b>Corrosión:</b> ${esc(it.corrosion)}` : ""}</div>
          </div>
        </div>`;
      }).join("") +
      `</div>` +
      `<div class="note"><b>Dual wield:</b> Mountain Howling (main) + Varagon's Attack (offhand). Con <b>Joined Force</b> (Bladerunner), el offhand aporta 60% de su daño al main hand. Corrosión <b>Arrogance</b> en ambas armas y en el anillo Stream of Steel para maximizar el daño físico.</div>`;
  }

  function renderSystems(b) {
    const sys = b.systems || {};
    const blocks = [
      ["Pactspirits", sys.pactspirits],
      ["Divinity Slates", sys.divinitySlates],
      ["Kismets", sys.kismets],
      ["Hero Memories", sys.memories],
      ["Followers", sys.followers],
      ["Curses", sys.curses]
    ];
    el("sistemas").innerHTML =
      `<div class="section-head"><span class="num">04</span><h2>Mascotas y sistemas</h2><div class="desc">Pactspirits, slates, kismets, memorias, follower y curses que conforman el build.</div></div>` +
      `<div class="sys-grid">` +
      blocks.map(([title, arr]) => {
        const items = list(arr);
        return `<div class="sys-card"><h3>${esc(title)}</h3>${
          items.length ? items.map(it => `<div class="item"><b>${esc(it.name)}</b><small>${esc(it.config || "")}</small></div>`).join("")
            : `<div class="item"><small>Sin configurar</small></div>`}</div>`;
      }).join("") +
      `</div>`;
  }

  function renderProgreso(b) {
    const phases = list(b.progreso);
    el("progreso").innerHTML =
      `<div class="section-head"><span class="num">05</span><h2>Progresión 0 → Endgame</h2><div class="desc">Cuatro fases reproducibles paso a paso en el juego.</div></div>` +
      phases.map(p => `<div class="phase">
        <span class="tag">${esc(p.fase)}</span>
        <h3>${esc(p.objetivo)}</h3>
        <div class="obj">${esc(p.meta || "")}</div>
        <dl>
          ${p.hero_level ? `<dt>Nivel héroe</dt><dd>${esc(p.hero_level)}</dd>` : ""}
          ${p.skills ? `<dt>Skills</dt><dd>${esc(p.skills)}</dd>` : ""}
          ${p.talentos ? `<dt>Talentos</dt><dd>${esc(p.talentos)}</dd>` : ""}
          ${p.equipo ? `<dt>Equipo</dt><dd>${esc(p.equipo)}</dd>` : ""}
          ${p.mascotas ? `<dt>Mascotas</dt><dd>${esc(p.mascotas)}</dd>` : ""}
          ${p.sistemas ? `<dt>Sistemas</dt><dd>${esc(p.sistemas)}</dd>` : ""}
          ${p.defensa ? `<dt>Defensa</dt><dd>${esc(p.defensa)}</dd>` : ""}
        </dl>
      </div>`).join("");
  }

  function renderDatos(b) {
    const bench = (b.stats && b.stats.benchmark) || {};
    el("datos").innerHTML =
      `<div class="section-head"><span class="num">06</span><h2>Datos y procedencia</h2></div>` +
      `<div class="card">
        <h3>Benchmark calculado</h3>
        <dl class="phase" style="font-size:14px;grid-template-columns:140px 1fr">
          <dt>DPS</dt><dd>${fmtNum(bench.dps)}</dd>
          <dt>EHP</dt><dd>${fmtNum(bench.ehp)}</dd>
          <dt>Fuente</dt><dd>${esc(bench.fuente || "lab/damage_engine.py + build_model.py")}</dd>
          <dt>Confianza</dt><dd>${esc(bench.confianza || "media-alta")}</dd>
        </dl>
      </div>` +
      `<div class="note"><b>Nota:</b> ${esc(b.ss15_adaptacion || "")}</div>` +
      `<div class="footer">Código de referencia MIT · Datos y arte del juego pertenecen a sus respectivos propietarios. Build orientada a SS14 Tartarus (season actual).</div>`;
  }

  function render(b, catalog) {
    renderNav(b);
    renderHero(b);
    renderSkills(b);
    // stageRanks: shortId -> rank de la etapa seleccionada (para que el tablero muestre esa etapa)
    const lp = list(b.talents && b.talents.levelingPlan);
    if (lp.length) {
      stageRanks = {};
      lp[state.stage].cores.forEach(c => { stageRanks[c.short] = c.rank; });
    }
    renderTalents(b, catalog);
    renderEquipo(b);
    renderSystems(b);
    renderProgreso(b);
    renderDatos(b);
  }

  function init() {
    const b = build();
    if (!b) { el("root").innerHTML = "<p>No se encontró la build Rehan Berserker en los datos.</p>"; return; }
    loadCatalog().then(cat => {
      render(b, cat);
      // scroll spy
      const links = Array.from(document.querySelectorAll("[data-nav]"));
      const sections = ["resumen","skills","talentos","equipo","sistemas","progreso","datos"].map(id => el(id)).filter(Boolean);
      function onScroll() {
        const y = window.scrollY + 120;
        let active = sections[0];
        for (const s of sections) { if (s.offsetTop <= y) active = s; }
        links.forEach(l => l.classList.toggle("active", l.getAttribute("data-nav") === (active && active.id)));
      }
      window.addEventListener("scroll", onScroll, { passive: true });
      onScroll();
    });
  }

  window.TLI_GUIA = { init };
})();
