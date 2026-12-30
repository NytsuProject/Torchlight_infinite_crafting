// Guia TLI — Rehan Berserker SS14. Renderizador de guia (no compendium).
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

  function build() {
    const data = window.TLI_DATA || {};
    const builds = list(data.builds && data.builds.builds);
    const b = builds.find(x => x.id === "rehan_berserker_ss14_guia") || builds[builds.length - 1] || null;
    if (!b) return null;
    return b;
  }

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

  function renderTalents(b) {
    const trees = list(b.talents && b.talents.trees);
    el("talentos").innerHTML =
      `<div class="section-head"><span class="num">02</span><h2>Talentos</h2><div class="desc">${esc(b.talents && b.talents.pointsAvailable)} puntos. Los cores marcan la filosofía del build. Pónlos en este orden.</div></div>` +
      `<div class="talent-grid">` +
      trees.map(t => {
        const cores = list(t.coreTalents);
        return `<div class="talent-tree">
          <h3>${esc(t.name)}</h3>
          <div class="pts">${esc(t.points)} puntos invertidos</div>
          ${cores.map(c => `<div class="talent-core">
            <div class="rank">${esc(c.points)}</div>
            <div><div class="nm">${esc(c.name || c.nodeId)}</div><div class="mods">${esc(c.config || c.mods || "")}</div></div>
          </div>`).join("")}
        </div>`;
      }).join("") +
      `</div>` +
      `<div class="note"><b>Orden de inversión:</b> 1) Bladerunner → <b>Joined Force</b> (dual wield, offhand 60%). 2) Goddess of Hunting → <b>Rushed</b> (+dmg tras mover). 3) Ronin → <b>Falling Leaves</b> (+Attack Damage) y <b>Tradeoff</b> (+Melee Damage dual wield).</div>`;
  }

  function renderEquipo(b) {
    const items = (b.equipment && b.equipment.items) || {};
    const slotLabel = { weapon: "Arma", offhand: "Arma secundaria", helmet: "Casco", chest: "Armadura", gloves: "Guantes", boots: "Botas", belt: "Cinturón", ring1: "Anillo 1", ring2: "Anillo 2", amulet: "Colgante" };
    const slots = list(b.equipment && b.equipment.slots);
    el("equipo").innerHTML =
      `<div class="section-head"><span class="num">03</span><h2>Equipo y crafteo</h2><div class="desc">Cada pieza con afijos, corrosión y crafteo. Los legendarios son el núcleo del daño.</div></div>` +
      `<div class="gear-grid">` +
      slots.map(s => {
        const it = items[s];
        if (!it) return "";
        const rarity = (it.rarity || "rare").toLowerCase();
        const affixes = list(it.affixes || it.mods);
        return `<div class="gear-item ${rarity === "legendary" ? "legendary" : ""}">
          <div class="slot">${esc(slotLabel[s] || s)}</div>
          <div class="name">${esc(it.name)}</div>
          <span class="rarity rarity-${rarity}">${esc(it.rarity || "Rare")} · ${esc(it.type || "")}</span>
          <ul class="affix-list">${affixes.map(a => `<li>${esc(a)}</li>`).join("")}</ul>
          <div class="craft-box ${it.corrosion ? "corr" : ""}"><b>Crafteo / Corrosión:</b> ${esc(it.crafting || "")}${it.corrosion ? `<br><b>Corrosión:</b> ${esc(it.corrosion)}` : ""}</div>
        </div>`;
      }).join("") +
      `</div>`;
  }

  function renderSystems(b) {
    const sys = b.systems || {};
    const blocks = [
      ["Pactspirits", sys.pactspirits, "mascotas"],
      ["Divinity Slates", sys.divinitySlates, "slates"],
      ["Kismets", sys.kismets, "kismets"],
      ["Hero Memories", sys.memories, "memories"],
      ["Followers", sys.followers, "follower"],
      ["Curses", sys.curses, "curse"]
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

  function render(b) {
    renderNav(b);
    renderHero(b);
    renderSkills(b);
    renderTalents(b);
    renderEquipo(b);
    renderSystems(b);
    renderProgreso(b);
    renderDatos(b);
  }

  function init() {
    const b = build();
    if (!b) { el("root").innerHTML = "<p>No se encontró la build Rehan Berserker en los datos.</p>"; return; }
    render(b);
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
  }

  window.TLI_GUIA = { init };
})();
