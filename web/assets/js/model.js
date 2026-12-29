/* Versioned build model shared by Laboratory, Inspector and Share codes. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.TLI_Model = api;
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  const SCHEMA_VERSION = 1;
  const DEFAULT_GAME_VERSION = "SS14";
  const DEFAULT_DATA_VERSION = "2026-12-29-community-snapshot";
  const SLOT_IDS = ["weapon", "offhand", "helmet", "chest", "gloves", "boots", "belt", "ring1", "ring2", "amulet"];
  const SYSTEM_KEYS = ["pactspirits", "divinitySlates", "kismets", "memories", "followers"];

  function clone(value) {
    return value == null ? value : JSON.parse(JSON.stringify(value));
  }
  function now() { return new Date().toISOString(); }
  function uid(prefix = "build") {
    const random = globalThis.crypto && globalThis.crypto.randomUUID
      ? globalThis.crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
    return `${prefix}-${Date.now().toString(36)}-${random}`;
  }
  function slug(value) {
    return String(value || "").toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  }
  function asArray(value) { return Array.isArray(value) ? value : []; }
  function asObject(value) { return value && typeof value === "object" && !Array.isArray(value) ? value : {}; }
  function text(value, fallback = "") { return value == null ? fallback : String(value); }
  function num(value, fallback = null) {
    if (value === "" || value == null) return fallback;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
  }
  function normalizeName(value) { return slug(text(value).replace(/\s*\([^)]*\)\s*$/g, "")); }

  function defaultSlots() {
    return SLOT_IDS.map(id => ({ id, label: id, verified: false }));
  }

  function createBuild(options = {}) {
    const timestamp = now();
    const hero = options.hero || null;
    const trait = options.trait || null;
    return {
      schemaVersion: SCHEMA_VERSION,
      id: options.id || null,
      name: options.name || "Nueva build",
      author: options.author || "Tú",
      owner: options.owner || "local",
      readOnly: Boolean(options.readOnly),
      gameVersion: options.gameVersion || DEFAULT_GAME_VERSION,
      dataVersion: options.dataVersion || DEFAULT_DATA_VERSION,
      createdAt: timestamp,
      updatedAt: timestamp,
      hero: hero ? { id: hero.id, name: hero.name, shortName: hero.shortName || hero.name } : null,
      trait: trait ? { id: trait.id, name: trait.name, mechanics: trait.mechanics || "" } : null,
      progress: { level: null, talentPointsAvailable: 100, mode: "sandbox" },
      skills: [],
      unlinkedSupports: [],
      talents: { trees: [], pointsAvailable: 100, mode: "sandbox", unmapped: [] },
      equipment: { slots: asArray(options.slots).length ? clone(options.slots) : defaultSlots(), items: {}, unassigned: [] },
      systems: { pactspirits: [], divinitySlates: [], kismets: [], memories: [], followers: [] },
      stats: { benchmark: null, base: {}, modifiers: [] },
      crafting: [],
      notes: options.notes || "",
      variants: [],
      loadouts: [],
      metadata: { source: "local", dataStatus: "draft", sources: [] },
    };
  }

  function catalogMaps(catalog) {
    const maps = { skills: new Map(), trees: new Map(), legendaries: new Map(), bases: new Map(), pacts: new Map(), slates: new Map() };
    asArray(catalog && catalog.skills).forEach(item => {
      maps.skills.set(item.id, item);
      maps.skills.set(slug(item.name), item);
      maps.skills.set(slug(item.slug), item);
    });
    asArray(catalog && catalog.talentTrees).forEach(item => {
      maps.trees.set(item.id, item);
      maps.trees.set(slug(item.name), item);
    });
    const equipment = asObject(catalog && catalog.equipment);
    asArray(equipment.legendaries).forEach(item => {
      maps.legendaries.set(item.id, item);
      maps.legendaries.set(slug(item.name), item);
      maps.legendaries.set(slug(item.slug), item);
    });
    asArray(equipment.bases).forEach(item => {
      maps.bases.set(item.id, item);
      maps.bases.set(slug(item.name), item);
    });
    asArray(catalog && catalog.pactspirits).forEach(item => {
      maps.pacts.set(item.id, item);
      maps.pacts.set(slug(item.name), item);
    });
    asArray(catalog && catalog.slates).forEach(item => {
      maps.slates.set(item.id, item);
      maps.slates.set(slug(item.name), item);
    });
    return maps;
  }

  function findSkill(catalog, name) {
    if (!catalog) return null;
    const maps = catalogMaps(catalog);
    const raw = text(name);
    return maps.skills.get(raw) || maps.skills.get(slug(raw)) || maps.skills.get(normalizeName(raw)) || null;
  }
  function findTree(catalog, name) {
    if (!catalog) return null;
    const maps = catalogMaps(catalog);
    return maps.trees.get(text(name)) || maps.trees.get(slug(name)) || null;
  }
  function findLegendary(catalog, name) {
    if (!catalog) return null;
    const maps = catalogMaps(catalog);
    return maps.legendaries.get(text(name)) || maps.legendaries.get(slug(name)) || maps.legendaries.get(normalizeName(name)) || null;
  }
  function findSystem(catalog, key, name) {
    if (!catalog) return null;
    if (key === "divinitySlates") {
      const resolved = findSlate(catalog, { name: text(name) }, text(name));
      return resolved.record;
    }
    const maps = catalogMaps(catalog);
    const map = key === "pactspirits" ? maps.pacts : null;
    if (!map) return null;
    return map.get(text(name)) || map.get(slug(name)) || map.get(normalizeName(name)) || null;
  }

  // Divinity slate IDs and names are not unique in SS14. Keep this resolver
  // separate from the legacy name map: a partial record must never inherit
  // pool/kind/effect from an arbitrary homonymous record.
  function slateNormalize(value) {
    return String(value == null ? "" : value).normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  }
  function slateEffectKey(value) {
    return slateNormalize(String(value || "").replace(/\(max active divinity:\s*\d+\)/gi, ""))
      .replace(/_point_s(?=_|$)/g, "_point").replace(/_points(?=_|$)/g, "_point")
      .replace(/_stack_s(?=_|$)/g, "_stack").replace(/_(\d+(?:\.\d+)?)_s(?=_|$)/g, "_$1s");
  }
  function findSlate(catalog, raw, fallbackName) {
    const records = asArray(catalog && catalog.slates);
    const isObject = Boolean(raw && typeof raw === "object" && !Array.isArray(raw));
    const source = isObject ? raw : {};
    const present = value => value != null && String(value) !== "";
    const id = present(source.id) ? String(source.id) : null;
    const pool = present(source.pool) ? String(source.pool) : null;
    const kind = present(source.kind) ? String(source.kind) : null;
    const effect = isObject && source.effect != null ? source.effect : (!isObject ? fallbackName : null);
    const name = isObject ? text(source.name || source.rawName || "") : "";
    let candidates;
    if (!isObject) {
      // Legacy divinity_slates components contain effect text, not stable IDs.
      if (!String(fallbackName || "").trim()) return { record: null, ambiguous: false };
      candidates = records.filter(entry => slateEffectKey(entry.effect) === slateEffectKey(fallbackName));
    } else {
      const strong = id != null || pool != null || kind != null || effect != null;
      candidates = records.filter(entry => {
        if (id != null && String(entry.id) !== id) return false;
        if (pool != null && entry.pool !== pool) return false;
        if (kind != null && entry.kind !== kind) return false;
        if (effect != null && slateEffectKey(entry.effect) !== slateEffectKey(effect)) return false;
        return true;
      });
      if (!strong) {
        if (!name) return { record: null, ambiguous: false };
        candidates = records.filter(entry => slateNormalize(entry.name) === slateNormalize(name));
      } else if (name && candidates.length > 1) {
        // A display name can narrow an incomplete ID, but a custom name must
        // not make an otherwise unique strong identity unresolved.
        const named = candidates.filter(entry => slateNormalize(entry.name) === slateNormalize(name));
        if (named.length) candidates = named;
      }
    }
    return { record: candidates.length === 1 ? candidates[0] : null, ambiguous: candidates.length > 1 };
  }

  function skillFromName(name, level, catalog) {
    const record = findSkill(catalog, name);
    const raw = text(name, "Habilidad sin identificar");
    return {
      slot: 0,
      skillId: record ? record.id : null,
      name: record ? record.name : raw,
      level: num(level, 1),
      quality: null,
      supports: [],
      notes: "",
      catalogStatus: record ? "linked" : "unverified",
    };
  }

  function supportFromName(name, slot, catalog) {
    const record = findSkill(catalog, name);
    const raw = text(name, "Soporte sin identificar");
    return {
      slot,
      skillId: record ? record.id : null,
      name: record ? record.name : raw,
      level: null,
      catalogStatus: record ? "linked" : "unverified",
    };
  }

  function itemFromCatalog(record, options = {}) {
    if (!record) return null;
    const affixes = asArray(record.affixes).map(rawAffix => {
      const affix = typeof rawAffix === "string" ? { text: rawAffix } : (rawAffix || {});
      return {
      id: text(affix.id || slug(affix.text)),
      text: text(affix.text),
      corrodedText: text(affix.corroded || affix.corrodedText || affix.text),
      tier: null,
      value: null,
      status: "catalog-range",
      };
    });
    return {
      catalogId: record.id,
      name: record.name,
      baseName: record.baseName || "",
      baseId: record.baseId || null,
      type: record.type || "Equipamiento",
      slot: record.slot || "unknown",
      rarity: record.rarity || "legendary",
      level: options.level == null ? null : num(options.level),
      requiredLevel: null,
      baseStats: [],
      implicit: asArray(record.implicit),
      affixes,
      corrosion: Boolean(options.corroded),
      crafting: null,
      dataStatus: "catalog-range-not-roll",
      imageReference: record.imageReference || null,
    };
  }

  function slotFromLabel(label) {
    const value = text(label).toLowerCase();
    if (/wand|sword|axe|hammer|bow|crossbow|pistol|musket|cannon|claw|dagger|weapon|arma/.test(value)) return "weapon";
    if (/shield|offhand|mano/.test(value)) return "offhand";
    if (/helmet|casco/.test(value)) return "helmet";
    if (/chest|armor|peto|armadura/.test(value)) return "chest";
    if (/glove|guante/.test(value)) return "gloves";
    if (/boot|shoe|bota/.test(value)) return "boots";
    if (/belt|cintur/.test(value)) return "belt";
    if (/ring|anillo/.test(value)) return "ring1";
    if (/necklace|amulet|collar/.test(value)) return "amulet";
    return "unknown";
  }

  function itemFromLegacy(raw, catalog) {
    const source = text(raw);
    const name = source.replace(/\s*\([^)]*\)\s*$/g, "").trim() || source;
    const labelMatch = source.match(/\(([^)]*)\)/);
    const record = findLegendary(catalog, name);
    let item;
    if (record) {
      item = itemFromCatalog(record);
      item.dataStatus = "legacy-catalog-link";
    } else {
      item = {
        catalogId: null, name: source, baseName: "", baseId: null,
        type: "No verificado", slot: "unknown", rarity: "legendary",
        level: null, requiredLevel: null, baseStats: [], implicit: [], affixes: [],
        corrosion: false, crafting: null, dataStatus: "legacy-incomplete", imageReference: null,
      };
    }
    const labelSlot = slotFromLabel(labelMatch ? labelMatch[1] : "");
    if (labelSlot !== "unknown") item.slot = labelSlot;
    if (item.slot === "unknown" && record) item.slot = record.slot || "unknown";
    item.legacyName = source;
    return item;
  }

  function normalizeTalentNode(name, tree) {
    const raw = text(name);
    const clean = raw.replace(/\s*\([^)]*\)\s*$/g, "").trim();
    const core = asArray(tree.coreTalents).find(node => slug(node.name) === slug(clean));
    if (core) return { nodeId: core.id, points: null, kind: "core", status: "legacy-unverified-points" };
    const node = asArray(tree.nodes).find(candidate =>
      asArray(candidate.mods).some(mod => slug(mod) === slug(clean)) || slug(candidate.name) === slug(clean));
    if (node) return { nodeId: node.id, points: null, kind: "node", status: "legacy-unverified-points" };
    return null;
  }

  function normalizeSystems(value, key, catalog) {
    return asArray(value).map(raw => {
      const source = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
      const name = text(source.name || source.rawName || (typeof raw === "object" ? source.effect || "" : raw));
      const resolved = key === "divinitySlates"
        ? findSlate(catalog, raw, name)
        : { record: findSystem(catalog, key, name), ambiguous: false };
      const record = resolved.record;
      return {
        ...source,
        id: source.id || (record ? record.id : null),
        name: source.name || (record ? record.name : name),
        rawName: source.rawName || name,
        config: source.config || name,
        level: source.level == null ? null : source.level,
        catalogStatus: source.catalogStatus || (record ? "linked" : resolved.ambiguous ? "ambiguous" : "legacy-text"),
        ...(record && record.pool && !source.pool ? { pool: record.pool } : {}),
        ...(record && record.kind && !source.kind ? { kind: record.kind } : {}),
        ...(record && record.effect != null && source.effect == null ? { effect: record.effect } : {}),
      };
    });
  }

  function normalizeBuild(input, catalog) {
    if (!input || typeof input !== "object") throw new Error("La build no es un objeto JSON válido.");
    // Already-versioned records are cloned and completed, never trusted blindly.
    if (input.schemaVersion && Array.isArray(input.skills) && input.equipment && input.systems) {
      const base = createBuild({ id: input.id, name: input.name, author: input.author, owner: input.owner, readOnly: input.readOnly });
      const merged = Object.assign(base, clone(input));
      merged.schemaVersion = SCHEMA_VERSION;
      merged.skills = asArray(merged.skills).map((skill, index) => Object.assign(skillFromName(skill.name || skill.skillId, skill.level, catalog), clone(skill), { slot: index }));
      merged.talents = Object.assign({ trees: [], pointsAvailable: null, mode: "legacy", unmapped: [] }, clone(merged.talents || {}));
      merged.equipment = Object.assign({ slots: defaultSlots(), items: {}, unassigned: [] }, clone(merged.equipment || {}));
      merged.equipment.slots = asArray(merged.equipment.slots).length ? merged.equipment.slots : defaultSlots();
      merged.equipment.items = asObject(merged.equipment.items);
      merged.equipment.unassigned = asArray(merged.equipment.unassigned);
      // Equipment items may be stored by base/legendary id with only baseName or
      // mods — fill a display name so the inspector never renders "undefined".
      Object.values(merged.equipment.items).forEach(item => {
        if (!item || typeof item !== "object") return;
        if (!item.name) {
          item.name = item.baseName || (item.baseId || "").replace(/^(base|legendary):/, "").replace(/_/g, " ") || "Equipamiento";
        }
        if (!Array.isArray(item.affixes) && Array.isArray(item.mods)) {
          item.affixes = item.mods;
        }
      });
      merged.talents.trees = asArray(merged.talents.trees);
      merged.skills = asArray(merged.skills);
      merged.systems = Object.assign({ pactspirits: [], divinitySlates: [], kismets: [], memories: [], followers: [] }, clone(merged.systems || {}));
      SYSTEM_KEYS.forEach(key => { merged.systems[key] = asArray(merged.systems[key]); });
      merged.stats = Object.assign({ benchmark: null, base: {}, modifiers: [] }, clone(merged.stats || {}));
      merged.metadata = Object.assign({ source: "import", dataStatus: "imported", sources: [] }, clone(merged.metadata || {}));
      merged.updatedAt = merged.updatedAt || now();
      return merged;
    }

    // Migrate the repository's original community build shape to schema v1.
    const legacy = clone(input);
    const components = asObject(legacy.componentes);
    const heroName = text(legacy.hero);
    const traitName = text(legacy.trait);
    const hero = heroName ? { id: slug(heroName), name: heroName, shortName: heroName.split(" ").pop() } : null;
    const trait = traitName ? { id: text(legacy.trait_id) || slug(traitName), name: traitName, mechanics: "" } : null;
    const build = createBuild({
      id: legacy.id || uid(), name: legacy.name || `${heroName || "Build"} · ${traitName || "Sin trait"}`,
      author: "Comunidad", owner: "community", readOnly: true,
      gameVersion: legacy.gameVersion || DEFAULT_GAME_VERSION,
      notes: legacy.notas || "",
    });
    build.metadata = {
      source: "repository-community", dataStatus: "legacy-partial",
      sources: asArray(legacy.fuentes), tier: legacy.tier || null,
      stage: asArray(legacy.stage), affectedDecember2026: Boolean(legacy.afectado_dic2026),
    };
    const activeNames = asArray(components.active_skills);
    const supportNames = asArray(components.support_skills);
    const legacySkill = asObject(legacy.skill);
    build.skills = activeNames.map((name, index) => {
      const skill = skillFromName(name, index === 0 ? legacySkill.level : 1, catalog);
      skill.slot = index;
      skill.supports = supportNames.map((support, supportIndex) => supportFromName(support, supportIndex, catalog));
      return skill;
    });
    if (!build.skills.length && supportNames.length) {
      build.unlinkedSupports = supportNames.map((name, index) => supportFromName(name, index, catalog));
    }
    build.talents.pointsAvailable = null;
    build.talents.mode = "legacy-partial";
    const talentData = asObject(components.talentos);
    build.talents.trees = asArray(talentData.arboles).map(name => {
      const tree = findTree(catalog, name);
      return { id: tree ? tree.id : slug(name), name: tree ? tree.name : text(name), nodes: [], coreTalents: [] };
    });
    asArray(talentData.nodos_clave).forEach(name => {
      let matched = false;
      for (const treeState of build.talents.trees) {
        const tree = findTree(catalog, treeState.name);
        const node = tree && normalizeTalentNode(name, tree);
        if (node) {
          if (node.kind === "core") treeState.coreTalents.push(node);
          else treeState.nodes.push(node);
          matched = true;
          break;
        }
      }
      if (!matched) build.talents.unmapped.push(text(name));
    });

    const items = asArray(components.legendary_gear);
    const usedSlots = new Set();
    items.forEach(raw => {
      const item = itemFromLegacy(raw, catalog);
      let slot = item.slot;
      if (slot === "ring1" && usedSlots.has("ring1")) slot = "ring2";
      if (slot === "unknown" || usedSlots.has(slot)) {
        build.equipment.unassigned.push(item);
      } else {
        build.equipment.items[slot] = item;
        usedSlots.add(slot);
      }
    });
    SYSTEM_KEYS.forEach(key => {
      const sourceKey = key === "divinitySlates" ? "divinity_slates" : key;
      build.systems[key] = normalizeSystems(components[sourceKey], key, catalog);
    });
    const estimation = asObject(legacy.estimacion);
    if (Object.keys(estimation).length) {
      build.stats.benchmark = {
        dps: num(estimation.dps), ehp: num(estimation.ehp), perCast: num(estimation.per_cast),
        baseTotal: num(estimation.base_total), confidence: estimation.confianza || "no indicada",
        source: "Benchmark del repositorio; no recalculado por el editor",
      };
    }
    build.progress.mode = "legacy-partial";
    build.progress.talentPointsAvailable = null;
    return build;
  }

  function validateBuild(build, catalog) {
    const errors = [];
    const warnings = [];
    if (!build || typeof build !== "object") return { errors: ["Build vacía o inválida."], warnings };
    if (build.schemaVersion !== SCHEMA_VERSION) errors.push(`Esquema ${build.schemaVersion || "desconocido"} no soportado; se requiere v${SCHEMA_VERSION}.`);
    if (!build.name || !String(build.name).trim()) errors.push("La build necesita un nombre.");
    if (!build.hero) warnings.push("Aún no se ha seleccionado un héroe.");
    if (!build.trait) warnings.push("Aún no se ha seleccionado una especialización.");
    asArray(build.skills).forEach((skill, index) => {
      if (index > 4) errors.push(`La habilidad ${index + 1} supera el máximo de 5 ranuras del catálogo SS14.`);
      asArray(skill.supports).forEach((support, supportIndex) => {
        if (supportIndex > 4) errors.push(`${skill.name}: más de 5 soportes.`);
        if (support.skillId && asArray(skill.supports).filter(item => item.skillId === support.skillId).length > 1) {
          warnings.push(`${skill.name}: el soporte ${support.name} está duplicado; comprueba las restricciones del juego.`);
        }
      });
    });
    const points = num(build.talents && build.talents.pointsAvailable);
    if (points != null) {
      let spent = 0;
      asArray(build.talents && build.talents.trees).forEach(tree => {
        asArray(tree.nodes).concat(asArray(tree.coreTalents)).forEach(node => { spent += num(node.points, 0) || 0; });
      });
      if (spent > points) errors.push(`Puntos invertidos (${spent}) superiores al presupuesto (${points}).`);
    }
    return { errors, warnings, valid: errors.length === 0 };
  }

  function manualStats(build) {
    const stats = asObject(build && build.stats);
    const values = {};
    const sources = {};
    Object.entries(asObject(stats.base)).forEach(([key, value]) => {
      const number = num(value, 0) || 0;
      values[key] = number;
      sources[key] = [{ label: "Valor base introducido por el usuario", value: number }];
    });
    asArray(stats.modifiers).forEach(modifier => {
      if (modifier.mode !== "flat") return; // Percentages and conditional rules are deliberately not guessed.
      const key = text(modifier.stat);
      const value = num(modifier.value, 0) || 0;
      values[key] = (values[key] || 0) + value;
      (sources[key] = sources[key] || []).push({ label: modifier.source || modifier.label || "Modificador manual", value });
    });
    return { values, sources, status: Object.keys(values).length ? "manual-only" : "pending" };
  }

  function talentSpent(build) {
    let spent = 0;
    asArray(build && build.talents && build.talents.trees).forEach(tree => {
      asArray(tree.nodes).concat(asArray(tree.coreTalents)).forEach(node => { spent += num(node.points, 0) || 0; });
    });
    return spent;
  }

  function utf8Bytes(value) {
    if (typeof TextEncoder !== "undefined") return new TextEncoder().encode(value);
    const encoded = encodeURIComponent(value); const bytes = [];
    for (let index = 0; index < encoded.length; index += 1) {
      if (encoded[index] === "%") { bytes.push(parseInt(encoded.slice(index + 1, index + 3), 16)); index += 2; }
      else bytes.push(encoded.charCodeAt(index));
    }
    return Uint8Array.from(bytes);
  }
  function utf8Text(bytes) {
    if (typeof TextDecoder !== "undefined") return new TextDecoder().decode(bytes);
    return decodeURIComponent([...bytes].map(byte => `%${byte.toString(16).padStart(2, "0")}`).join(""));
  }
  function encodeShare(build) {
    const json = JSON.stringify(build);
    if (typeof Buffer !== "undefined") return Buffer.from(json, "utf8").toString("base64url");
    const bytes = utf8Bytes(json);
    let binary = "";
    bytes.forEach(byte => { binary += String.fromCharCode(byte); });
    return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
  }
  function decodeShare(code) {
    if (!code || typeof code !== "string") throw new Error("Falta el código de compartición.");
    let json;
    if (typeof Buffer !== "undefined") json = Buffer.from(code, "base64url").toString("utf8");
    else {
      const normalized = code.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(code.length / 4) * 4, "=");
      const binary = atob(normalized);
      const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
      json = utf8Text(bytes);
    }
    const value = JSON.parse(json);
    if (!value || value.schemaVersion !== SCHEMA_VERSION) throw new Error("El código no contiene un build compatible con este esquema.");
    return value;
  }

  function compareBuilds(left, right) {
    const skillNames = build => asArray(build.skills).map(skill => skill.name);
    const gearNames = build => Object.values(asObject(build.equipment && build.equipment.items)).filter(Boolean).map(item => item.name);
    const systemNames = (build, key) => asArray(build.systems && build.systems[key]).map(item => item.name);
    const talentNames = build => asArray(build.talents && build.talents.trees).flatMap(tree => [
      ...asArray(tree.nodes).map(node => node.nodeId), ...asArray(tree.coreTalents).map(node => node.nodeId),
    ]);
    const sections = [
      { id: "hero", label: "Héroe y especialización", left: [left.hero && left.hero.name, left.trait && left.trait.name].filter(Boolean).join(" · "), right: [right.hero && right.hero.name, right.trait && right.trait.name].filter(Boolean).join(" · ") },
      { id: "skills", label: "Habilidades", left: skillNames(left), right: skillNames(right) },
      { id: "talents", label: "Talentos", left: talentNames(left), right: talentNames(right) },
      { id: "gear", label: "Equipamiento", left: gearNames(left), right: gearNames(right) },
      { id: "systems", label: "Sistemas complementarios", left: SYSTEM_KEYS.flatMap(key => systemNames(left, key)), right: SYSTEM_KEYS.flatMap(key => systemNames(right, key)) },
    ];
    sections.forEach(section => {
      const a = new Set(asArray(section.left).map(String)); const b = new Set(asArray(section.right).map(String));
      section.onlyLeft = [...a].filter(value => !b.has(value));
      section.onlyRight = [...b].filter(value => !a.has(value));
      section.different = section.onlyLeft.length > 0 || section.onlyRight.length > 0;
    });
    const leftDps = left.stats && left.stats.benchmark && left.stats.benchmark.dps;
    const rightDps = right.stats && right.stats.benchmark && right.stats.benchmark.dps;
    sections.push({ id: "benchmark", label: "DPS benchmark (no recalculado)", left: leftDps == null ? "No disponible" : leftDps, right: rightDps == null ? "No disponible" : rightDps, different: leftDps !== rightDps, onlyLeft: [], onlyRight: [] });
    return sections;
  }

  return {
    SCHEMA_VERSION, DEFAULT_GAME_VERSION, DEFAULT_DATA_VERSION, SLOT_IDS, SYSTEM_KEYS,
    clone, uid, slug, num, createBuild, normalizeBuild, validateBuild, manualStats, talentSpent,
    encodeShare, decodeShare, compareBuilds, findSkill, findTree, findLegendary, findSystem, findSlate, slateEffectKey,
    itemFromCatalog, skillFromName, supportFromName, catalogMaps, slotFromLabel,
  };
});
