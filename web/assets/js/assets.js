/* Local-first game artwork registry.
 * The reference import is deliberately separate from the old remote image
 * manifest: remote URLs are audit metadata, never silently loaded by the UI.
 */
(function (root) {
  "use strict";

  function localPath(value) {
    if (!value || typeof value !== "string") return null;
    return /^(assets\/|\.\/assets\/)/.test(value) && !/^https?:/i.test(value) ? value.replace(/^\.\//, "") : null;
  }
  function entryPath(entry) {
    if (typeof entry === "string") return localPath(entry);
    return entry && localPath(entry.path || entry.src);
  }
  function initial(value) {
    return String(value || "?").replace(/[^A-Za-z0-9]/g, "").slice(0, 1).toUpperCase() || "?";
  }
  function normalize(value) {
    return String(value == null ? "" : value).normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  }
  function effectKey(value) {
    return normalize(String(value || "").replace(/\(max active divinity:\s*\d+\)/gi, ""))
      .replace(/_point_s(?=_|$)/g, "_point").replace(/_points(?=_|$)/g, "_point")
      .replace(/_stack_s(?=_|$)/g, "_stack").replace(/_(\d+(?:\.\d+)?)_s(?=_|$)/g, "_$1s");
  }
  function coordinate(node) {
    if (!node) return null;
    if (Array.isArray(node.coordinate)) return node.coordinate.map(Number).join(",");
    if (node.col != null && node.row != null) return `${Number(node.col)},${Number(node.row)}`;
    const match = String(node.id || "").match(/:(\d+):(\d+)$/);
    return match ? `${Number(match[1])},${Number(match[2])}` : null;
  }

  class AssetRegistry {
    constructor(catalog, manifest, legacyIcons, referenceAssets) {
      this.catalog = catalog || {};
      this.manifest = manifest || {};
      this.legacyIcons = legacyIcons || {};
      this.referenceAssets = referenceAssets || {};
      this.cache = new Map();
      this.failures = new Set();
    }

    reference(kind, key, fallback) {
      const group = this.manifest[kind] || {};
      const entry = group[key] || group[normalize(key)];
      const src = entryPath(entry);
      const reference = typeof entry === "string" && !src ? entry : entry && (entry.src || entry.reference);
      return { src, reference: reference || null, kind, status: src ? "local-manifest" : reference ? "remote-reference-unverified" : "missing", fallback: fallback || initial(key), referenceNote: src ? "Recurso local registrado en el manifiesto." : reference ? "Referencia remota no verificada; no se carga como recurso reutilizable." : "No hay una imagen local verificada para este registro." };
    }

    localTalentIcon(name) {
      const entry = this.manifest.talents && this.manifest.talents[name];
      return entryPath(entry);
    }

    // Kept for callers that used the old effect-icon helper. New talent views
    // use resolveTalent, which does not mistake an effect icon for exact art.
    effectIcon(mods) {
      const value = (Array.isArray(mods) ? mods.join(" ") : String(mods || "")).toLowerCase();
      const rules = [
        [/cold|frost|freeze/, "DmgCold"], [/fire|flame|burn/, "DmgFire"],
        [/lightning|electro|shock/, "DmgLightning"], [/chaos|erosion/, "DmgChaos"],
        [/critical|crit/, "Crit01"], [/attack speed|cast speed|haste/, "CastSpeed"],
        [/energy shield|\bes\b|shield/, "Es"], [/evasion|evade|deflection/, "Evasion"],
        [/armor|armour|defence/, "Armor"], [/projectile|bow|arrow/, "Bow01"],
        [/area|aoe/, "Area"], [/duration/, "Duration"], [/ailment|dot|persistent/, "Ailment"],
        [/damage|daño|dano/, "DmgAll"], [/attack|atk/, "Atk"],
      ];
      const rule = rules.find(([pattern]) => pattern.test(value));
      return rule ? this.localTalentIcon(rule[1]) : null;
    }

    localResult(src, kind, fallback, note, status) {
      const path = localPath(src);
      return { src: path, kind, status: status || (path ? "local-reference" : "missing"), fallback: fallback || initial(kind), referenceNote: note || (path ? "Icono local importado de TLI-Dummy-Lab." : "No hay icono local verificado en la referencia.") };
    }

    resolveHero(hero, trait) {
      const fallback = initial(hero && (hero.shortName || hero.name) || trait && trait.name);
      if (!hero) return this.localResult(null, "hero", fallback);
      const ref = this.referenceAssets;
      let src = null;
      let heroFallback = false;
      if (trait && ref.heroPortraits) src = ref.heroPortraits[`${hero.id}:${trait.id}`];
      if (!src && trait && ref.heroes) {
        const shortName = hero.shortName || String(hero.name || "").split(" ").pop();
        src = ref.heroes[normalize(`${shortName} ${trait.name}`)] || ref.heroes[normalize(`${hero.name} ${trait.name}`)];
      }
      if (!src && ref.heroPortraits && ref.heroPortraits[hero.id]) {
        src = ref.heroPortraits[hero.id];
        heroFallback = Boolean(trait);
      }
      if (src) {
        const result = this.localResult(
          src, "hero", fallback,
          heroFallback ? "Fallback explícito: retrato general del héroe; no se verifica como retrato individual de este trait." : "Retrato local de TLI-Dummy-Lab; arte del juego, no un icono genérico.",
          heroFallback ? "local-hero-fallback" : "local-exact-reference",
        );
        result.isFallback = heroFallback;
        return result;
      }
      // Legacy local images remain usable, but remote CDN URLs are not loaded.
      const key = trait && trait.id || hero.id;
      const local = this.reference("portraits", key, fallback);
      if (local.src) return local;
      const legacy = this.legacyIcons.portraits && this.legacyIcons.portraits[key];
      const legacySrc = entryPath(legacy);
      if (legacySrc) return { src: legacySrc, kind: "hero", status: "local-legacy", fallback, referenceNote: "Recurso local heredado." };
      return { ...local, src: null, status: legacy ? "remote-reference-unverified" : "missing", reference: legacy || local.reference, fallback };
    }

    resolveSkill(skill) {
      if (!skill) return this.localResult(null, "skill", "?");
      const ref = this.referenceAssets;
      const fallback = initial(skill.name || skill.skillId);
      const keys = [skill.name, skill.skillId, skill.id, skill.slug].filter(Boolean);
      for (const key of keys) {
        const src = ref.skills && (ref.skills[normalize(key)] || ref.skills[key]);
        if (src) return this.localResult(src, skill.category || "skill", fallback, "Icono local del skill/support importado de TLI-Dummy-Lab.");
      }
      const local = this.reference("skills", skill.name, fallback);
      if (local.src) return local;
      const inline = entryPath(skill.icon);
      if (inline) return { src: inline, kind: skill.category, status: "local-inline", fallback };
      return { ...local, src: null, status: skill.icon ? "remote-reference-unverified" : "missing", reference: skill.icon || local.reference, kind: skill.category || "skill", fallback };
    }

    resolveTalent(node, tree) {
      const fallback = initial(tree && tree.name) || "T";
      if (!node || !tree) return this.localResult(null, "talent", fallback);
      const refTree = this.referenceAssets.trees && this.referenceAssets.trees[normalize(tree.name)];
      let src = null;
      let exact = false;
      if (refTree) {
        const coord = coordinate(node);
        if (coord && refTree.nodes && refTree.nodes[coord]) { src = refTree.nodes[coord]; exact = true; }
        if (!src && refTree.core) {
          src = refTree.core[normalize(node.name)];
          exact = Boolean(src);
        }
      }
      if (src) return { src: localPath(src), kind: "talent", status: exact ? "local-exact-reference" : "missing", fallback, imageReference: node.imageReference || null, referenceNote: exact ? "Icono exacto local de TLI-Dummy-Lab, emparejado por coordenada/core talent." : "El icono exacto no está disponible en la referencia importada." };
      return this.localResult(null, "talent", fallback, "No se encontró arte exacto; no se sustituye por un icono de efecto genérico.");
    }

    resolveTree(tree) {
      const refTree = tree && this.referenceAssets.trees && this.referenceAssets.trees[normalize(tree.name)];
      return refTree && refTree.emblem ? this.localResult(refTree.emblem, "tree", initial(tree.name), "Emblema local de TLI-Dummy-Lab.") : this.localResult(null, "tree", initial(tree && tree.name));
    }

    resolveTrait(node, hero, trait) {
      const fallback = initial(node && node.name) || "T";
      if (!hero || !trait || !node) return this.localResult(null, "trait", fallback);
      const icons = this.referenceAssets.traitIcons || {};
      const src = icons[`${hero.id}:${trait.id}:${node.id}`] || icons[`${hero.id}:${trait.id}:${node.requiredLevel}`] || icons[`${hero.id}:${trait.id}:${(node.index == null ? 0 : node.index)}`];
      return src ? this.localResult(src, "trait", fallback, "Icono local del trait importado de TLI-Dummy-Lab.") : this.localResult(null, "trait", fallback);
    }

    resolveItem(item, record) {
      const value = record || item || {};
      const ref = this.referenceAssets;
      const keys = [value.name, value.baseName, item && item.name, item && item.baseName].filter(Boolean);
      for (const key of keys) {
        const src = ref.gear && (ref.gear[normalize(key)] || ref.gear[key]);
        if (src) return this.localResult(src, "gear", initial(key), "Icono local de equipamiento importado de TLI-Dummy-Lab.");
      }
      return this.localResult(null, "gear", initial(value.name || item && item.name), "No hay icono local verificado para esta pieza.");
    }

    resolveSystem(kind, record) {
      const value = record || {};
      const groupName = kind === "divinitySlates" ? "slates" : kind === "pact" ? "pactspirits" : kind === "memories" || kind === "heroMemories" ? "heroMemories" : kind;
      const group = this.referenceAssets[groupName] || {};
      const keys = [value.id, value.name, value.slug].filter(Boolean);
      for (const key of keys) {
        const src = group[normalize(key)] || group[key];
        if (src) return this.localResult(src, kind, initial(value.name), "Recurso local importado de TLI-Dummy-Lab.");
      }
      return this.localResult(null, kind, initial(value.name), "No hay icono local verificado para este sistema.");
    }

    resolveSlate(record) {
      const value = record || {};
      const fallback = initial(value.name || value.rawName);
      const records = Array.isArray(this.referenceAssets.slateRecords) ? this.referenceAssets.slateRecords : [];
      // A legacy build may only contain id/name. Never choose arbitrarily
      // between repeated catalog IDs: require the complete record when more
      // than one effect shares that ID.
      const present = field => value[field] != null && String(value[field]) !== "";
      const id = present("id") ? String(value.id) : null;
      const pool = present("pool") ? String(value.pool) : null;
      const kind = present("kind") ? String(value.kind) : null;
      const effect = value.effect != null ? value.effect : null;
      const name = present("name") ? String(value.name) : present("rawName") ? String(value.rawName) : "";
      const strong = id != null || pool != null || kind != null || effect != null;
      let candidates = records.filter(entry => {
        if (id != null && String(entry.id) !== id) return false;
        if (pool != null && entry.pool !== pool) return false;
        if (kind != null && entry.kind !== kind) return false;
        if (effect != null && entry.effectKey !== effectKey(effect)) return false;
        return true;
      });
      if (!strong) {
        if (!name) candidates = [];
        else candidates = records.filter(entry => normalize(entry.name) === normalize(name));
      } else if (name && candidates.length > 1) {
        const named = candidates.filter(entry => normalize(entry.name) === normalize(name));
        if (named.length) candidates = named;
      }
      const entry = candidates.length === 1 ? candidates[0] : null;
      if (entry && entry.path) {
        const result = this.localResult(entry.path, "slate", fallback, entry.note, entry.status);
        result.match = entry.match || null;
        result.reference = entry.reference || null;
        result.isFallback = !["local-exact-effect", "local-exact-name", "local-prism-reference"].includes(entry.status);
        return result;
      }
      const note = candidates.length > 1
        ? "El registro SS14 tiene varios efectos con el mismo ID; sin pool/tipo/efecto no se puede elegir un icono sin ambigüedad."
        : "La referencia no proporciona un icono local verificado para este registro; se conserva el fallback de inicial.";
      return this.localResult(null, "slate", fallback, note, candidates.length > 1 ? "ambiguous-record" : "missing");
    }

    preload(src) {
      if (!src || this.cache.has(src)) return this.cache.get(src) || null;
      if (typeof Image === "undefined") return null;
      const promise = new Promise(resolve => {
        const image = new Image();
        image.onload = () => { this.failures.delete(src); resolve(true); };
        image.onerror = () => { this.failures.add(src); resolve(false); };
        image.src = src;
      });
      this.cache.set(src, promise);
      return promise;
    }

    report() {
      const ref = this.referenceAssets;
      const local = Array.isArray(ref.files) ? ref.files.length : Object.keys(ref.files || {}).length;
      const references = Object.keys(this.manifest.portraits || {}).length + Object.keys(this.manifest.skills || {}).length;
      return { localReferenceFiles: local, remoteReferences: references, failed: [...this.failures], skillCoverage: ref.skillCoverage || null, heroCoverage: ref.heroCoverage || null, heroMemoryCoverage: ref.heroMemoryCoverage || null, slateCoverage: ref.slateCoverage || null };
    }
  }

  root.TLI_Assets = { AssetRegistry, localPath, normalize, coordinate, effectKey };
})(typeof window !== "undefined" ? window : globalThis);
