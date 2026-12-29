/* Local AI-style build designer.
 * It turns a short brief into a complete, inspectable proposal using only the
 * versioned catalog. It is intentionally a rules-based local designer, not a
 * remote model and not a DPS simulator.
 */
(function (root, factory) {
  const Model = root.TLI_Model || (typeof require === "function" ? require("./model.js") : null);
  const api = factory(Model);
  if (typeof module === "object" && module.exports) module.exports = api;
  root.TLI_Designer = api;
})(typeof window !== "undefined" ? window : globalThis, function (Model) {
  "use strict";

  const GOALS = [
    { id: "damage", label: "Daño explosivo", keywords: ["damage", "daño", "dano", "critical", "crítico", "critico", "fire", "fuego", "lightning", "rayo"], trees: ["God of Might", "God of War", "Warrior", "Goddess of Deception"] },
    { id: "spell", label: "Hechizos elementales", keywords: ["spell", "hechizo", "elemental", "ice", "hielo", "frost", "fire", "fuego", "lightning", "rayo"], trees: ["Goddess of Knowledge", "God of Machines", "Magister", "Elementalist"] },
    { id: "minion", label: "Minions y daño_area", keywords: ["minion", "minions", "sentry", "sombra", "shadow", "area", "aoe"], trees: ["God of Machines", "Goddess of Knowledge", "Machinist", "Alchemist"] },
    { id: "defense", label: "Supervivencia", keywords: ["defense", "defensa", "vida", "armor", "armadura", "evasion", "evitación", "shield", "escudo", "life"], trees: ["Goddess of Hunting", "Sentinel", "God of War", "Warrior"] },
    { id: "mobility", label: "Movilidad y critical", keywords: ["speed", "velocidad", "movement", "movimiento", "blink", "dash", "critical", "crítico", "critico"], trees: ["Goddess of Hunting", "Marksman", "Shadowdancer", "Ronin"] },
  ];
  const list = value => Array.isArray(value) ? value : [];
  const text = value => String(value == null ? "" : value).toLowerCase();
  const normalize = value => Model.slug(value);

  function seeded(seed) {
    let value = 2166136261;
    for (const char of String(seed)) { value ^= char.charCodeAt(0); value = Math.imul(value, 16777619); }
    return function () {
      value += 0x6D2B79F5;
      let t = value;
      t = Math.imul(t ^ t >>> 15, t | 1);
      t ^= t + Math.imul(t ^ t >>> 7, t | 61);
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function pick(values, random) { return values.length ? values[Math.floor(random() * values.length)] : null; }
  function rank(record, goal, random) {
    const haystack = text([record.name, ...(list(record.tags)), ...(list(record.mods)), record.mechanics, record.effect].join(" "));
    let score = random() * 5;
    for (const keyword of goal.keywords) if (haystack.includes(keyword)) score += 4;
    if (record.category === "active" && /attack|spell|projectile|minion|persistent/.test(haystack)) score += 1;
    return score;
  }
  function ranked(records, goal, random) {
    return records.map(record => ({ record, score: rank(record, goal, random) })).sort((a, b) => b.score - a.score).map(item => item.record);
  }
  function goalFromBrief(brief) {
    const input = text(brief);
    if (/minion|sentry|sombra|shadow|invoc/.test(input)) return GOALS.find(goal => goal.id === "minion");
    if (/defensa|superviv|vida|armadura|escudo|tank|defense/.test(input)) return GOALS.find(goal => goal.id === "defense");
    if (/velocidad|movilidad|blink|dash|esquiv/.test(input)) return GOALS.find(goal => goal.id === "mobility");
    if (/hechizo|elemental|hielo|fuego|rayo|spell|ice|fire|lightning/.test(input)) return GOALS.find(goal => goal.id === "spell");
    return GOALS.find(goal => goal.id === "damage");
  }
  function systemState(record) {
    return record ? {
      id: record.id || null, name: record.name, rawName: record.name, config: record.name, level: null, catalogStatus: "linked",
      // Keep the catalog identity as well as the display name. Divinity slate
      // IDs can repeat for different effects; these fields make the saved
      // proposal inspectable without changing the SS14 catalog itself.
      ...(record.pool ? { pool: record.pool } : {}),
      ...(record.kind ? { kind: record.kind } : {}),
      ...(record.effect != null ? { effect: record.effect } : {}),
    } : null;
  }
  function makeSkills(catalog, goal, random) {
    const active = list(catalog.skills).filter(record => record.category === "active");
    const supports = list(catalog.skills).filter(record => record.category === "support" && !/^Activation Medium:/i.test(record.name));
    const chosen = ranked(active, goal, random).slice(0, 4);
    return chosen.map((record, index) => {
      const skill = Model.skillFromName(record.name, Math.min(40, 20 + index * 5), catalog);
      const chain = ranked(supports, goal, random).filter(support => support.id !== record.id).slice(0, index === 0 ? 3 : 2);
      skill.supports = chain.map((support, supportIndex) => {
        const linked = Model.supportFromName(support.name, supportIndex, catalog);
        linked.level = 1;
        return linked;
      });
      return skill;
    });
  }
  function makeEquipment(catalog, goal, random, build) {
    const records = list(catalog.equipment && catalog.equipment.legendaries);
    const used = new Set();
    const slots = list(catalog.equipmentSlotTemplate);
    for (const slot of slots) {
      const candidates = records.filter(record => {
        if (used.has(record.id)) return false;
        if (slot.id === "ring1" || slot.id === "ring2") return record.slot === "ring";
        return record.slot === slot.id;
      });
      const record = ranked(candidates, goal, random)[0];
      if (!record) continue;
      used.add(record.id);
      build.equipment.items[slot.id] = Model.itemFromCatalog(record, { level: 60 });
    }
  }
  function makeSystems(catalog, goal, random, build, trees) {
    const pacts = ranked(list(catalog.pactspirits), goal, random);
    const kismets = ranked(list(catalog.kismets), goal, random);
    const followers = ranked(list(catalog.followers), goal, random);
    const memories = ranked(list(catalog.heroMemories), goal, random);
    build.systems.pactspirits = [systemState(pacts[0])].filter(Boolean);
    build.systems.kismets = [systemState(kismets[0])].filter(Boolean);
    build.systems.followers = [systemState(followers[0])].filter(Boolean);
    build.systems.memories = [systemState(memories[0])].filter(Boolean);
    const treeNames = new Set(trees.map(tree => tree.name));
    const slate = list(catalog.slates).find(record => treeNames.has(record.pool) && record.kind === "core") || list(catalog.slates).find(record => record.kind === "core" && record.name !== "Divinity Slate");
    build.systems.divinitySlates = [systemState(slate)].filter(Boolean);
  }
  function allocateTree(tree, budget, goal, random) {
    const state = { id: tree.id, name: tree.name, nodes: [], coreTalents: [] };
    let spent = 0;
    const rankOf = id => { const found = state.nodes.find(node => node.nodeId === id); return found ? found.points : 0; };
    const addRank = (node, amount) => {
      const found = state.nodes.find(item => item.nodeId === node.id);
      if (found) found.points += amount;
      else state.nodes.push({ nodeId: node.id, points: amount, kind: "node", status: "ai-configured" });
      spent += amount;
    };
    const allocateRegular = (limit) => {
      let guard = 0;
      while (spent < limit && guard++ < 100) {
        const eligible = list(tree.nodes).filter(node => {
          const required = Model.num(node.requiredPoints, 0) || 0;
          const max = Model.num(node.maxPoints, 1) || 1;
          return required <= spent && rankOf(node.id) < max;
        });
        if (!eligible.length) break;
        const preferred = ranked(eligible, goal, random);
        const node = preferred[0] || pick(eligible, random);
        const max = Model.num(node.maxPoints, 1) || 1;
        const remaining = limit - spent;
        const desired = Math.min(max - rankOf(node.id), remaining, 1 + Math.floor(random() * 3));
        if (desired <= 0) break;
        addRank(node, desired);
      }
    };
    // Reserve two points for a core when the tree has the usual 12-point gate.
    allocateRegular(Math.max(0, Math.min(budget - 2, 12)));
    const cores = ranked(list(tree.coreTalents), goal, random).filter(core => (Model.num(core.requiredPoints, 0) || 0) <= spent);
    if (cores.length && spent < budget) {
      const core = cores[0];
      state.coreTalents.push({ nodeId: core.id, points: 1, kind: "core", status: "ai-configured" });
      spent += 1;
    }
    allocateRegular(budget);
    return { state, spent };
  }
  function makeTalents(catalog, goal, random, build) {
    const availableTrees = list(catalog.talentTrees);
    const preferred = goal.trees.map(name => availableTrees.find(tree => tree.name === name)).filter(Boolean);
    const others = ranked(availableTrees.filter(tree => !preferred.includes(tree)), goal, random);
    const trees = [...preferred, ...others].slice(0, 2);
    const share = Math.max(1, Math.floor(32 / Math.max(1, trees.length)));
    let remaining = 32;
    build.talents.trees = trees.map(tree => {
      const allocation = allocateTree(tree, Math.min(share, remaining), goal, random);
      remaining -= allocation.spent;
      return allocation.state;
    });
    build.talents.pointsAvailable = 32;
    build.talents.mode = "ai-proposal";
    build.progress.talentPointsAvailable = 32;
  }

  function generate(catalog, options = {}) {
    if (!catalog || !list(catalog.heroes).length || !list(catalog.skills).length) throw new Error("El catálogo no está cargado.");
    const brief = String(options.brief || "Daño elemental con una build equilibrada");
    const goal = options.goal && GOALS.find(item => item.id === options.goal) || goalFromBrief(brief);
    const random = seeded(`${brief}|${goal.id}|${options.salt || ""}|${options.heroId || ""}`);
    const heroes = list(catalog.heroes);
    const requestedHero = options.heroId && heroes.find(hero => hero.id === options.heroId || normalize(hero.name) === normalize(options.heroId));
    const hero = requestedHero || ranked(heroes, goal, random)[0];
    const trait = options.traitId && list(hero.traits).find(item => item.id === options.traitId) || pick(list(hero.traits), random);
    const build = Model.createBuild({ slots: catalog.equipmentSlotTemplate, name: `${goal.label} · ${hero.shortName || hero.name}` });
    build.name = `${goal.label} · ${hero.shortName || hero.name}`;
    build.author = "Diseñador IA local";
    build.owner = "local";
    build.readOnly = true;
    build.progress.level = Model.num(options.level, 60) || 60;
    build.hero = { id: hero.id, name: hero.name, shortName: hero.shortName || hero.name };
    build.trait = trait ? { id: trait.id, name: trait.name, mechanics: trait.mechanics || "" } : null;
    build.skills = makeSkills(catalog, goal, random);
    makeEquipment(catalog, goal, random, build);
    makeTalents(catalog, goal, random, build);
    makeSystems(catalog, goal, random, build, build.talents.trees);
    build.stats = { benchmark: null, base: {}, modifiers: [], ai: { goal: goal.id, label: goal.label, note: "Puntuación heurística de afinidad; no es DPS ni una simulación." } };
    build.metadata = {
      source: "ai-local-designer", dataStatus: "ai-proposal", designer: "TLI local rules-based designer",
      prompt: brief, goal: goal.id, sources: ["https://github.com/TomSelleck09/TLI-Dummy-Lab"],
      assumptions: ["La compatibilidad de soportes no resuelta queda pendiente.", "Los rangos de equipo son de catálogo, no rolls equipados.", "No se calcula DPS automáticamente."],
    };
    return build;
  }

  return { generate, GOALS, goalFromBrief, seeded };
});
