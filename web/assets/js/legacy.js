/* app.js — render del Laboratorio TLI. Consume window.TLI_DATA (data.js). */
(function () {
  const D = window.TLI_DATA || null;
  const $ = (s, r = document) => r.querySelector(s);
  const el = (html) => { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstChild; };
  const fmt = (n) => (typeof n === "number" ? n.toLocaleString("es") : n);

  if (!D) {
    $("#content").innerHTML = '<div class="empty">Error: no se pudo cargar <code>data.js</code>. ' +
      'Ejecuta <code>python scripts/sync_data.py</code> y sirve la carpeta con un servidor ' +
      '(<code>python -m http.server</code> en <code>web/</code>).</div>';
    return;
  }

  const tabs = {
    inicio: renderInicio, heroes: renderHeroes, builds: renderBuilds, calc: renderCalc,
    sistemas: renderSistemas, parches: renderParches, novedades: renderNovedades, sim: renderSim, fuentes: renderFuentes,
  };

  function go(tab) {
    document.querySelectorAll("#nav button").forEach(b => b.classList.toggle("active", b.dataset.tab === tab));
    const c = $("#content"); c.innerHTML = ""; (tabs[tab] || renderInicio)(c);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  /* ---------- INICIO ---------- */
  function renderInicio(c) {
    const est = D.sistemas.estado;
    const heroesCount = D.heroes.heroes.length;
    const traitsCount = D.heroes.heroes.reduce((a, h) => a + h.traits.length, 0);
    c.appendChild(el(`<h2 class="section">Inicio</h2>`));
    c.appendChild(el(`<p class="lead">Laboratorio vivo de theorycrafting para Torchlight: Infinite. ` +
      `Información verificada, builds actualizados, verificación matemática y simulaciones teóricas ` +
      `sobre todos los sistemas actuales y próximos.</p>`));

    const kpi = el(`<div class="kpi"></div>`);
    kpi.appendChild(kpiBox(est.temporada_vigente, "Temporada vigente"));
    kpi.appendChild(kpiBox(heroesCount, "Héroes"));
    kpi.appendChild(kpiBox(traitsCount, "Traits"));
    kpi.appendChild(kpiBox((D.builds.builds || []).length, "Builds de ejemplo"));
    c.appendChild(kpi);

    const cd = el(`<div class="card" style="margin:14px 0">
      <h3>⏳ Cuenta regresiva a ${est.siguiente_temporada}</h3>
      <div id="countdown" style="font-size:26px;font-weight:800;color:var(--accent)">cargando…</div>
      <p class="note">Preview: ${est.preview_siguiente || "—"} · Lanzamiento: ${est.siguiente_inicio}</p>
    </div>`);
    c.appendChild(cd);
    startCountdown($("#countdown", cd), est.siguiente_inicio);

    c.appendChild(el(`<div class="infobox"><b>¿Cómo funciona?</b> Cada dato numérico lleva fuente y nivel de ` +
      `confianza. El laboratorio contrasta patch notes oficiales con bases de datos comunitarias y marca ` +
      `desacuerdos. Usa la <b>Calculadora</b> para ver paso a paso cómo se calcula el daño, y el ` +
      `<b>Simulador</b> para estimar varianza.</div>`));
  }
  function kpiBox(n, l) { return el(`<div class="box"><div class="n">${n}</div><div class="l">${l}</div></div>`); }
  function startCountdown(node, iso) {
    const target = new Date(iso).getTime();
    function tick() {
      const diff = target - Date.now();
      if (diff <= 0) { node.textContent = "¡Lanzado!"; return; }
      const d = Math.floor(diff / 864e5), h = Math.floor(diff % 864e5 / 36e5),
            m = Math.floor(diff % 36e5 / 6e4), s = Math.floor(diff % 6e4 / 1e3);
      node.textContent = `${d}d ${h}h ${m}m ${s}s`;
      setTimeout(tick, 1000);
    }
    tick();
  }

  /* ---------- HÉROES ---------- */
  function renderHeroes(c) {
    c.appendChild(el(`<h2 class="section">Héroes & Traits</h2>`));
    c.appendChild(el(`<p class="lead">12 héroes y ${D.heroes.heroes.reduce((a,h)=>a+h.traits.length,0)} traits en SS14. ` +
      `Iconos oficiales del juego (base de datos tlidb). Las cifras dentro de cada trait cambian cada temporada; ` +
      `revisa la base de datos oficial para valores actuales.</p>`));
    const toolbar = el(`<div class="toolbar"><input id="hsearch" placeholder="Buscar héroe o trait…"/></div>`);
    c.appendChild(toolbar);
    const wrap = el(`<div id="heroList"></div>`); c.appendChild(wrap);
    const ic = D.iconos || {};
    function portrait(tid) { return (ic.portraits && ic.portraits[tid]) || ""; }
    function imgTag(src, alt, cls) {
      const initial = String(alt || "?").replace(/[^A-Za-z0-9]/g, "").slice(0, 1).toUpperCase() || "?";
      return src ? `<img class="${cls}" src="${src}" alt="${alt}" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.style.display='inline-block';"/><span class="${cls} ph" style="display:none">${initial}</span>` : `<span class="${cls} ph">${initial}</span>`;
    }
    function draw(q) {
      wrap.innerHTML = "";
      D.heroes.heroes.forEach(h => {
        if (q && !(`${h.nombre} ${h.traits.map(t=>t.nombre).join(" ")}`.toLowerCase().includes(q))) return;
        const block = el(`<div class="hero-block card"></div>`);
        block.appendChild(el(`<div class="hero-head"><span class="name">${h.nombre}</span>` +
          `<span class="count">${h.traits.length} traits</span></div>`));
        const g = el(`<div class="grid cols-auto"></div>`);
        h.traits.forEach(t => {
          const av = portrait(t.id);
          g.appendChild(el(`<div class="card trait"><div class="trait-top">` +            imgTag(av, t.nombre, "portrait") +            `<h3>${t.nombre}</h3></div><p>${t.mecanica}</p>` +            `<span class="tag">${t.id}</span></div>`));
        });
        block.appendChild(g); wrap.appendChild(block);
      });
    }
    draw(""); $("#hsearch", toolbar).addEventListener("input", e => draw(e.target.value.toLowerCase()));
  }

  /* ---------- BUILDS ---------- */
  function renderBuilds(c) {
    c.appendChild(el(`<h2 class="section">Builds</h2>`));
    c.appendChild(el(`<p class="lead">Builds verificados de SS14 con daños base reales (wiki). Los DPS/EHP son ` +
      `<b>benchmark calculados</b> por el motor <code>lab/damage_engine.py</code> con gearing de referencia; ` +
      `recalibra con tu gear real usando la <b>Calculadora</b> y el <b>Simulador</b>.</p>`));
    const builds = D.builds.builds || [];
    const tb = el(`<div class="toolbar">
      <select id="fhero"><option value="">Todos los héroes</option></select>
      <select id="ftier"><option value="">Todos los tiers</option><option>S</option><option>A</option><option>B</option></select>
      <input id="bsearch" placeholder="Buscar build…"/></div>`);
    c.appendChild(tb);
    D.heroes.heroes.forEach(h => tb.querySelector("#fhero").appendChild(el(`<option value="${h.nombre}">${h.nombre}</option>`)));
    const grid = el(`<div class="grid cols-2" id="bgrid"></div>`); c.appendChild(grid);
    function draw() {
      const fh = $("#fhero").value, ft = $("#ftier").value, q = $("#bsearch").value.toLowerCase();
      grid.innerHTML = "";
      builds.filter(b => (!fh || b.hero === fh) && (!ft || b.tier === ft) &&
        (!q || `${b.hero} ${b.trait} ${b.key_skill}`.toLowerCase().includes(q)))
        .forEach(b => grid.appendChild(buildCard(b)));
      if (!grid.children.length) grid.appendChild(el(`<div class="empty">Sin resultados.</div>`));
    }
    ["#fhero", "#ftier", "#bsearch"].forEach(s => $(s).addEventListener("input", draw));
    draw();
  }
  function buildCard(b) {
    const comp = b.componentes || {};
    const ic = D.iconos || {};
    const list = (arr) => (Array.isArray(arr) ? arr : []).map(x => `<span class="tag">${x}</span>`).join("") || '<span class="tag">—</span>';
    const est = b.estimacion || {};
    const fmtN = (n) => (typeof n === "number" ? n.toLocaleString("es") : (n || "—"));
    const talentos = comp.talentos ? `<div class="stat"><span class="k">Talentos</span><span class="v">${(comp.talentos.arboles||[]).join(", ")}${comp.talentos.nodos_clave ? " · " + comp.talentos.nodos_clave.join(", ") : ""}</span></div>` : "";
    const nerf = b.afectado_dic2026 ? `<span class="tag nerf">nerf dic-26</span>` : "";

    const heroImg = (ic.portraits && ic.portraits[b.trait_id]) || "";
    const skillName = (comp.active_skills && comp.active_skills[0]) || b.key_skill || "";
    const skillImg = (ic.skills && ic.skills[skillName]) || "";

    const imgTag = (src, alt, cls) => { const initial = String(alt || "?").replace(/[^A-Za-z0-9]/g, "").slice(0, 1).toUpperCase() || "?"; return src ? `<img class="${cls}" src="${src}" alt="${alt}" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.style.display='inline-flex';"/><span class="${cls} ph" style="display:none">${initial}</span>` : `<span class="${cls} ph">${initial}</span>`; };

    return el(`<div class="card build-card">
      <div class="build-top">
        <div class="build-av">${imgTag(heroImg, b.hero, "avatar")}</div>
        <div style="flex:1">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
            <h3>${b.hero} · ${b.trait} ${nerf}</h3><span class="badge ${b.tier}">${b.tier}</span></div>
          <div class="build-skill">${imgTag(skillImg, skillName, "skillicon")} <b>${b.key_skill}</b></div>
        </div>
      </div>
      <div class="stat"><span class="k">Etapa</span><span class="v">${(b.stage||[]).join(", ")}</span></div>
      <div class="stat"><span class="k">Supports</span><span class="v">${list(comp.support_skills)}</span></div>
      <div class="stat"><span class="k">Pactspirits</span><span class="v">${list(comp.pactspirits)}</span></div>
      <div class="stat"><span class="k">Slates</span><span class="v">${list(comp.divinity_slates)}</span></div>
      <div class="stat"><span class="k">Legendarios</span><span class="v">${list(comp.legendary_gear)}</span></div>
      <div class="stat"><span class="k">Followers</span><span class="v">${list(comp.followers)}</span></div>
      ${talentos}
      <div class="stat"><span class="k">Scaling</span><span class="v">${comp.scaling ? comp.scaling.primary : "—"}</span></div>
      <div class="build-stats">
        <div class="bs"><div class="bs-n" style="color:var(--accent)">${fmtN(est.dps)}</div><div class="bs-l">DPS</div></div>
        <div class="bs"><div class="bs-n">${fmtN(est.ehp)}</div><div class="bs-l">EHP</div></div>
      </div>
      <div class="stat"><span class="k">Confianza</span><span class="v"><span class="badge ${est.confianza||"baja"}">${est.confianza||"baja"}</span></span></div>
      <p class="note">${b.notas || ""}</p>
      <p class="note">Fuentes: ${(b.fuentes||[]).join(", ")}</p>
    </div>`);
  }

  /* ---------- CALCULADORA ---------- */
  function renderCalc(c) {
    c.appendChild(el(`<h2 class="section">Calculadora de daño</h2>`));
    c.appendChild(el(`<p class="lead">Implementa la fórmula canónica de TLI (verificada contra el ejemplo ancla). ` +
      `Introduce tus modificadores y observa el desglose paso a paso.</p>`));

    c.appendChild(el(`<div class="infobox"><b>Inc vs More vs Gain</b> — <b>Increased</b> (inc): % <b>aditivos</b> entre sí ` +
      `(rendimientos decrecientes). <b>More</b> (adicional): % <b>multiplicativos</b> entre buckets distintos. ` +
      `<b>Gain</b>: daño extra añadido <b>después</b> de resolverse las capas previas. ` +
      `Un ataque usa daño de arma; un spell usa daño de la gema.</div>`));

    const wrap = el(`<div class="calc-wrap"></div>`);
    const form = el(`<div class="card">
      <div class="field"><label>Tipo de skill</label>
        <select id="skill_type"><option value="spell">Spell</option><option value="attack">Attack</option></select></div>
      <div class="grid cols-2">
        <div class="field"><label>Daño base</label><input id="base" type="number" value="100"></div>
        <div class="field"><label>Added (flat)</label><input id="added" type="number" value="26.5"></div>
        <div class="field"><label>Effectiveness</label><input id="effectiveness" type="number" step="0.01" value="1"></div>
        <div class="field"><label>Nivel de skill</label><input id="level" type="number" value="8"></div>
        <div class="field"><label>Increased % (adición)</label><input id="increased_pct" type="number" value="200"></div>
        <div class="field"><label>Gain %</label><input id="gain_pct" type="number" value="0"></div>
        <div class="field"><label>Crit chance %</label><input id="crit_chance" type="number" value="0"></div>
        <div class="field"><label>Crit mult %</label><input id="crit_mult_pct" type="number" value="200"></div>
        <div class="field"><label>Casts/s</label><input id="casts_per_sec" type="number" step="0.1" value="2"></div>
      </div>
      <div class="field"><label>Modificadores "More" % (uno por fila, multiplicativos)</label>
        <div class="row-list" id="moreRows"></div>
        <button class="btn secondary" id="addMore" style="margin-top:6px">+ añadir More</button></div>
      <div style="display:flex;gap:8px;margin-top:10px">
        <button class="btn" id="calcBtn">Calcular</button>
        <button class="btn secondary" id="presetAnchor">Cargar ejemplo ancla (Ice Lances)</button>
      </div>
    </div>`);
    const out = el(`<div class="result" id="calcOut">
      <div class="big" id="dpsOut">— DPS</div>
      <div class="breakdown" id="breakdown"></div></div>`);
    wrap.appendChild(form); wrap.appendChild(out); c.appendChild(wrap);

    const moreRows = $("#moreRows", form);
    function addMore(v) { const r = el(`<div class="mod-row"><input type="number" value="${v??30}"><button class="btn secondary" style="padding:6px 10px">×</button></div>`);
      r.querySelector("button").addEventListener("click", () => r.remove()); moreRows.appendChild(r); }
    addMore(30); addMore(28);
    $("#addMore", form).addEventListener("click", () => addMore(10));

    function readState() {
      return {
        skill_type: $("#skill_type").value, base: $("#base").value, added: $("#added").value,
        effectiveness: $("#effectiveness").value, level: $("#level").value,
        increased_pct: $("#increased_pct").value, gain_pct: $("#gain_pct").value,
        crit_chance: $("#crit_chance").value, crit_mult_pct: $("#crit_mult_pct").value,
        casts_per_sec: $("#casts_per_sec").value,
        more_pct: Array.from(moreRows.querySelectorAll("input")).map(i => i.value),
      };
    }
    function run() {
      const res = window.TLI_calc.compute(readState());
      $("#dpsOut").textContent = `${fmt(res.dps)} DPS`;
      $("#breakdown").innerHTML = res.breakdown.map(s => `<div class="step">${s}</div>`).join("");
    }
    $("#calcBtn", form).addEventListener("click", run);
    $("#presetAnchor", form).addEventListener("click", () => {
      $("#skill_type").value = "spell"; $("#base").value = 100; $("#added").value = 26.5;
      $("#effectiveness").value = 1; $("#level").value = 8; $("#increased_pct").value = 200;
      $("#gain_pct").value = 0; $("#crit_chance").value = 0; $("#crit_mult_pct").value = 200;
      $("#casts_per_sec").value = 2; moreRows.innerHTML = ""; addMore(30); addMore(28); run();
    });
    run();
  }

  /* ---------- SISTEMAS ---------- */
  function renderSistemas(c) {
    c.appendChild(el(`<h2 class="section">Sistemas del juego</h2>`));
    c.appendChild(el(`<p class="lead">Todos los sistemas actuales de Torchlight: Infinite (SS14), incluidos los próximos a llegar.</p>`));
    const grid = el(`<div class="grid cols-2"></div>`); c.appendChild(grid);
    D.sistemas.sistemas.forEach(s => grid.appendChild(el(`<div class="card"><h3>${s.nombre}</h3><p>${s.detalle}</p><span class="tag">${s.id}</span></div>`)));
  }

  /* ---------- PARQUES ---------- */
  function renderParches(c) {
    const p = D.parche;
    c.appendChild(el(`<h2 class="section">Parches & Cambios</h2>`));
    c.appendChild(el(`<p class="lead">${p.temporada} (inicio ${p.inicio}). Vigilancia de buffs/nerfs y reworks. ` +
      `El laboratorio re-etiqueta los builds afectados automáticamente.</p>`));

    const bal = p.balance_diciembre_2026 || {};
    c.appendChild(el(`<h3 style="margin-top:10px">Balance diciembre 2026</h3>`));
    c.appendChild(el(`<p class="note">Fuente: ${bal.fuente || "—"} · Confianza: ${bal.confianza || "—"} · Global: ${bal.global || "—"}</p>`));

    const lines = [];
    (bal.buffs || []).forEach(x => lines.push({ kind: "buff", obj: x.objetivo, det: x.detalle }));
    (bal.nerfs || []).forEach(x => lines.push({ kind: "nerf", obj: x.objetivo, det: x.detalle }));
    (bal.reworks || []).forEach(x => lines.push({ kind: "rework", obj: x.objetivo, det: x.detalle }));
    const box = el(`<div class="card" style="margin-top:10px"></div>`); c.appendChild(box);
    lines.forEach(l => box.appendChild(el(`<div class="patch-line">
      <span class="dot ${l.kind}"></span>
      <div><div class="kind">${l.kind}</div><b>${l.obj}</b><p style="margin:2px 0;color:var(--muted)">${l.det}</p></div>
    </div>`)));

    c.appendChild(el(`<h3 style="margin-top:18px">Resumen de lanzamiento SS14</h3>`));
    const rs = p.resumen_lanzamiento || {};
    const g = el(`<div class="grid cols-2"></div>`); c.appendChild(g);
    Object.entries(rs).forEach(([k, v]) => g.appendChild(el(`<div class="card"><h3 style="font-size:14px">${k.replace(/_/g," ")}</h3><p>${v}</p></div>`)));
  }

  /* ---------- NOVEDADES SS14 ---------- */
  function renderNovedades(c) {
    c.appendChild(el(`<h2 class="section">Novedades SS14 — Tartarus</h2>`));
    c.appendChild(el(`<p class="lead">Contenido nuevo verificado de la temporada Tartarus: legendarios, sistema de followers, skills y tier list.</p>`));

    // Legendarios
    if (D.legendarios && D.legendarios.legendarios) {
      c.appendChild(el(`<h3 style="margin-top:12px">Legendarios nuevos</h3>`));
      const grid = el(`<div class="grid cols-2"></div>`); c.appendChild(grid);
      D.legendarios.legendarios.forEach(L => {
        const stat = L.stats ? `<p style="color:var(--muted)">${L.stats}</p>` : "";
        const efe = L.efeito ? `<p>${L.efeito}</p>` : "";
        const sine = L.sinergia ? `<span class="tag" style="margin-top:4px">Sinergia: ${L.sinergia}</span>` : "";
        grid.appendChild(el(`<div class="card"><h3>${L.nombre} <span class="tag">${L.tipo} · lv ${L.nivel}</span></h3>${stat}${efe}<p class="note">Drop: ${L.drop}</p>${sine}</div>`));
      });
    }

    // Followers
    if (D.followers) {
      c.appendChild(el(`<h3 style="margin-top:16px">Sistema de Followers</h3>`));
      const m = D.followers.mecanica || {};
      c.appendChild(el(`<div class="infobox"><b>¿Cómo funciona?</b> ${m.skills || ""} ${m.prision || ""}</div>`));
      const grid = el(`<div class="grid cols-2"></div>`); c.appendChild(grid);
      (D.followers.especies || []).forEach(sp => grid.appendChild(el(`<div class="card"><h3>${sp.nombre}</h3><p>${sp.estilo}</p><p class="note">Ej. skills: ${sp.skills_ej.join(", ")}</p></div>`)));
      if (D.followers.ultimate_followers_ej && D.followers.ultimate_followers_ej.length) {
        c.appendChild(el(`<h3 style="margin-top:12px">Ultimate Followers destacados</h3>`));
        const g2 = el(`<div class="grid cols-2"></div>`); c.appendChild(g2);
        D.followers.ultimate_followers_ej.forEach(f => g2.appendChild(el(`<div class="card"><h3>${f.nombre}</h3><p>${f.efecto}</p></div>`)));
      }
    }

    // Skills nuevos
    if (D.skills_ss14 && D.skills_ss14.nuevos_active) {
      c.appendChild(el(`<h3 style="margin-top:16px">Skills activos nuevos</h3>`));
      const grid = el(`<div class="grid cols-2"></div>`); c.appendChild(grid);
      D.skills_ss14.nuevos_active.filter(s => s.nombre !== "PENDIENTE").forEach(s =>
        grid.appendChild(el(`<div class="card"><h3>${s.nombre} <span class="tag">${s.tipo}</span></h3><p>${s.desc}</p></div>`)));
    }

    // Tier list
    if (D.tiers && D.tiers.tiers) {
      c.appendChild(el(`<h3 style="margin-top:16px">Tier list SS14 (comunidad)</h3>`));
      c.appendChild(el(`<p class="note">Fuente: ${(D.tiers.fuente || []).join(", ")} · ${D.tiers.nota || ""}</p>`));
      const grouped = {};
      Object.entries(D.tiers.tiers).forEach(([k, v]) => { (grouped[v.tier] = grouped[v.tier] || []).push([k, v]); });
      Object.keys(grouped).sort().forEach(tier => {
        const card = el(`<div class="card" style="margin-top:10px"><h3 style="color:var(--accent)">Tier ${tier}</h3><div class="tier-row"></div></div>`);
        const row = $(".tier-row", card);
        grouped[tier].forEach(([k, v]) => {
          const nerf = v.afectado_dic2026 ? ` <span class="tag nerf">nerf dic-26</span>` : "";
          const nota = v.nota ? ` <span class="note">${v.nota}</span>` : "";
          row.appendChild(el(`<span class="chip">${k}<span class="tier-letter">${v.tier}</span>${nerf}${nota}</span>`));
        });
        c.appendChild(card);
      });
    }
  }

  /* ---------- SIMULADOR ---------- */
  function renderSim(c) {
    c.appendChild(el(`<h2 class="section">Simulador teórico</h2>`));
    c.appendChild(el(`<p class="lead">Monte Carlo sobre los modificadores actuales de la calculadora: ` +
      `modela la varianza de crítico y rolls de affix para dar DPS medio, p10 y p90.</p>`));
    c.appendChild(el(`<div class="infobox">Usa los valores de la <b>Calculadora</b> (abre esa pestaña, ajusta y vuelve aquí). ` +
      `El simulador lee el último estado calculado.</div>`));
    const out = el(`<div class="card" id="simOut"><p class="note">Abre la Calculadora, define tus valores y pulsa "Simular".</p></div>`);
    c.appendChild(out);
    const btn = el(`<button class="btn" id="simBtn" style="margin-top:12px">Simular (N=20000)</button>`);
    c.appendChild(btn);
    btn.addEventListener("click", () => {
      const s = window.__lastCalcState;
      if (!s) { out.innerHTML = '<p class="note">Primero calcula en la pestaña Calculadora.</p>'; return; }
      const n = 20000, rng = Math.random;
      const samples = [];
      const critMult = window.TLI_calc.num(s.crit_mult_pct) / 100;
      const critChance = window.TLI_calc.num(s.crit_chance) / 100;
      const cps = window.TLI_calc.num(s.casts_per_sec);
      for (let i = 0; i < n; i++) {
        // varianza de rolls de affix (+/-5%) y crítico explícito
        const roll = 0.95 + rng() * 0.10;
        const perCast = window.TLI_calc.compute(s).perCast * roll;
        const finalHit = (rng() < critChance) ? perCast * critMult : perCast;
        samples.push(finalHit * cps);
      }
      samples.sort((a, b) => a - b);
      const mean = samples.reduce((a, b) => a + b, 0) / n;
      const p10 = samples[Math.floor(0.10 * n)], p90 = samples[Math.floor(0.90 * n)];
      out.innerHTML = `<div class="stat"><span class="k">DPS medio</span><span class="v">${fmt(Math.round(mean))}</span></div>
        <div class="stat"><span class="k">p10 (bajo)</span><span class="v">${fmt(Math.round(p10))}</span></div>
        <div class="stat"><span class="k">p90 (alto)</span><span class="v">${fmt(Math.round(p90))}</span></div>
        <div class="stat"><span class="k">Varianza p10–p90</span><span class="v">${Math.round((p90 - p10) / mean * 100)}%</span></div>
        <p class="note">Iteraciones: ${n}. Modela crítico y ±5% de rolls de affix.</p>`;
    });
  }

  /* ---------- FUENTES ---------- */
  function renderFuentes(c) {
    c.appendChild(el(`<h2 class="section">Fuentes</h2>`));
    c.appendChild(el(`<p class="lead">Catálogo de fuentes autorizadas. Regla de conflicto: ` +
      `<b>oficial &gt; prensa &gt; comunidad consolidada &gt; foro</b>. Cada dato numérico enlaza a su fuente.</p>`));
    const t = el(`<table><thead><tr><th>ID</th><th>Fuente</th><th>Tipo</th><th>Confianza</th><th>URL</th></tr></thead><tbody></tbody></table>`);
    const tb = t.querySelector("tbody");
    D.fuentes.fuentes.forEach(f => tb.appendChild(el(`<tr>
      <td><code>${f.id}</code></td><td>${f.nombre}</td><td>${f.tipo}</td>
      <td><span class="badge ${f.confianza}">${f.confianza}</span></td>
      <td><a href="${f.url}" target="_blank" rel="noopener">link</a></td></tr>`)));
    c.appendChild(t);
  }

  // exponer último estado de la calculadora para el simulador
  const _compute = window.TLI_calc.compute;
  window.TLI_calc.compute = function (s) { window.__lastCalcState = s; return _compute(s); };

  window.TLI_LEGACY = { tabs, go };
})();
