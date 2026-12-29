/* Asset registry: local-first, with explicit reference/fallback states. */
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

  class AssetRegistry {
    constructor(catalog, manifest, legacyIcons) {
      this.catalog = catalog || {};
      this.manifest = manifest || {};
      this.legacyIcons = legacyIcons || {};
      this.cache = new Map();
      this.failures = new Set();
    }

    reference(kind, key, fallback) {
      // Remote URLs remain in the manifest/catalog for audit, but are not
      // silently treated as reusable local artwork.
      const group = this.manifest[kind] || {};
      const entry = group[key];
      const src = entryPath(entry);
      const reference = typeof entry === "string" && !src ? entry : entry && (entry.src || entry.reference);
      return { src, reference: reference || null, kind, status: src ? "local-manifest" : reference ? "remote-reference-unverified" : "missing", fallback: fallback || initial(key), referenceNote: src ? "Recurso local registrado en el manifiesto." : reference ? "Referencia remota no verificada; no se carga como recurso reutilizable." : "No hay una imagen local verificada para este registro." };
    }

    localTalentIcon(name) {
      const entry = this.manifest.talents && this.manifest.talents[name];
      return entryPath(entry);
    }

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

    resolveHero(hero, trait) {
      const key = trait && trait.id || hero && hero.id;
      const local = this.reference("portraits", key, initial(hero && (hero.shortName || hero.name)));
      if (local.src) return local;
      // Legacy icon maps are references only unless their value is a local path.
      const legacy = this.legacyIcons.portraits && this.legacyIcons.portraits[key];
      const legacySrc = entryPath(legacy);
      if (legacySrc) return { src: legacySrc, kind: "hero", status: "local-legacy", fallback: local.fallback };
      return { ...local, src: null, status: legacy ? "remote-reference-unverified" : "missing", reference: legacy || local.reference };
    }

    resolveSkill(skill) {
      if (!skill) return { src: null, kind: "skill", status: "missing", fallback: "?" };
      const local = this.reference("skills", skill.name, initial(skill.name));
      if (local.src) return local;
      const inline = entryPath(skill.icon);
      if (inline) return { src: inline, kind: skill.category, status: "local-inline", fallback: local.fallback };
      return { ...local, src: null, status: skill.icon ? "remote-reference-unverified" : "missing", reference: skill.icon || local.reference, kind: skill.category || "skill" };
    }

    resolveTalent(node, tree) {
      // The copied webp files are effect references, not exact node icons.
      const src = this.effectIcon(node && (node.mods || node.effect));
      return {
        src, kind: "talent", status: src ? "local-effect-reference" : "missing",
        fallback: tree ? initial(tree.name) : "T", imageReference: node && node.imageReference,
        referenceNote: src ? "Icono local de efecto; no es el arte exacto del nodo." : "Icono exacto no verificado.",
      };
    }

    resolveSystem(kind, record) {
      const key = record && (record.id || record.slug || record.name);
      const result = this.reference(kind, key, initial(record && record.name));
      if (result.src) return result;
      return { ...result, reference: record && record.imageReference || result.reference, referenceNote: "No hay una imagen local verificada para este registro." };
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
      const local = Object.keys(this.manifest.talents || {}).length;
      const references = Object.keys(this.manifest.portraits || {}).length + Object.keys(this.manifest.skills || {}).length;
      return { localEffectIcons: local, remoteReferences: references, failed: [...this.failures] };
    }
  }

  root.TLI_Assets = { AssetRegistry, localPath };
})(typeof window !== "undefined" ? window : globalThis);
