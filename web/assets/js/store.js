/* Local-first persistence. No backend or authentication is implied. */
(function (root, factory) {
  const api = factory(root.TLI_Model);
  if (typeof module === "object" && module.exports) module.exports = api;
  root.TLI_Store = api;
})(typeof window !== "undefined" ? window : globalThis, function (Model) {
  "use strict";

  const BUILDS_KEY = "tli.infinite-lab.builds.v1";
  const DRAFT_KEY = "tli.infinite-lab.draft.v1";

  function memoryStorage() {
    const values = new Map();
    return {
      persistent: false,
      getItem(key) { return values.has(key) ? values.get(key) : null; },
      setItem(key, value) { values.set(key, String(value)); },
      removeItem(key) { values.delete(key); },
    };
  }

  function browserStorage() {
    try {
      const storage = window.localStorage;
      const probe = "tli-storage-probe";
      storage.setItem(probe, "1");
      storage.removeItem(probe);
      storage.persistent = true;
      return storage;
    } catch (error) {
      return memoryStorage();
    }
  }

  class BuildStore {
    constructor(options = {}) {
      this.catalog = options.catalog || null;
      this.data = options.data || {};
      this.storage = options.storage || browserStorage();
      this.builds = [];
      this.loadErrors = [];
      this.load();
    }

    load() {
      this.builds = [];
      this.loadErrors = [];
      let raw = null;
      try { raw = this.storage.getItem(BUILDS_KEY); } catch (error) { this.loadErrors.push(error.message); }
      if (raw) {
        try {
          const parsed = JSON.parse(raw);
          const records = Array.isArray(parsed) ? parsed : parsed.builds;
          if (!Array.isArray(records)) throw new Error("El almacenamiento no contiene una lista de builds.");
          records.forEach(record => {
            try { this.builds.push(Model.normalizeBuild(record, this.catalog)); }
            catch (error) { this.loadErrors.push(error.message); }
          });
        } catch (error) {
          this.loadErrors.push(`No se pudo leer la biblioteca: ${error.message}`);
        }
      }
      // Merge from the repository's real community examples. Community builds are
      // read-only and data.js is the source of truth: their stored copy (in
      // localStorage) is replaced whenever data.js ships a newer version, so
      // updates to talents/equipment/benchmark always surface. Editable local
      // builds (not read-only) are preserved untouched.
      const examples = this.data.builds && Array.isArray(this.data.builds.builds) ? this.data.builds.builds : [];
      const byId = new Map(this.builds.map(build => [build.id, build]));
      examples.forEach(example => {
        try {
          const record = Model.normalizeBuild(example, this.catalog);
          const existing = byId.get(record.id);
          if (!existing) {
            this.builds.push(record);
            byId.set(record.id, record);
          } else if (existing.readOnly) {
            // Community/read-only build: always reflect the latest data.js copy.
            this.builds[this.builds.indexOf(existing)] = record;
            byId.set(record.id, record);
          }
        } catch (error) { this.loadErrors.push(error.message); }
      });
      this.persist();
    }

    persist() {
      try {
        this.storage.setItem(BUILDS_KEY, JSON.stringify({ schemaVersion: Model.SCHEMA_VERSION, builds: this.builds }));
        return true;
      } catch (error) {
        this.loadErrors.push(`No se pudo guardar en el almacenamiento: ${error.message}`);
        return false;
      }
    }

    list() {
      return [...this.builds].sort((a, b) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")));
    }
    get(id) { return this.builds.find(build => build.id === id) || null; }
    local(id) { const build = this.get(id); return build && !build.readOnly ? build : null; }

    save(build, options = {}) {
      const candidate = Model.normalizeBuild(build, this.catalog);
      const validation = Model.validateBuild(candidate, this.catalog);
      if (validation.errors.length && !options.allowInvalid) throw new Error(validation.errors.join(" "));
      if (candidate.readOnly && !options.force) throw new Error("Esta build es de solo lectura. Duplícala para editarla.");
      const existingIndex = this.builds.findIndex(item => item.id === candidate.id);
      if (existingIndex >= 0 && this.builds[existingIndex].readOnly && !options.force) {
        throw new Error("No puedes sobrescribir una build de comunidad. Duplícala primero.");
      }
      candidate.id = candidate.id || Model.uid();
      candidate.owner = "local";
      candidate.author = candidate.author || "Tú";
      candidate.readOnly = options.preserveReadOnly ? Boolean(candidate.readOnly) : false;
      candidate.updatedAt = new Date().toISOString();
      if (!candidate.createdAt) candidate.createdAt = candidate.updatedAt;
      candidate.metadata = Object.assign({}, candidate.metadata, { source: candidate.metadata.source || "local", dataStatus: "saved" });
      if (existingIndex >= 0) this.builds[existingIndex] = candidate;
      else this.builds.push(candidate);
      if (!this.persist()) throw new Error(this.loadErrors[this.loadErrors.length - 1] || "No se pudo guardar la build.");
      return candidate;
    }

    duplicate(id) {
      const original = this.get(id);
      if (!original) throw new Error("No se encontró la build que quieres duplicar.");
      const copy = Model.clone(original);
      copy.id = Model.uid();
      copy.name = `${original.name} · copia`;
      copy.author = "Tú";
      copy.owner = "local";
      copy.readOnly = false;
      copy.createdAt = new Date().toISOString();
      copy.updatedAt = copy.createdAt;
      copy.metadata = Object.assign({}, copy.metadata, { source: "duplicate", dataStatus: "saved", duplicatedFrom: original.id });
      return this.save(copy, { force: true });
    }

    remove(id) {
      const index = this.builds.findIndex(build => build.id === id);
      if (index < 0) return false;
      this.builds.splice(index, 1);
      this.persist();
      return true;
    }

    saveDraft(build) {
      try {
        this.storage.setItem(DRAFT_KEY, JSON.stringify(build));
        return true;
      } catch (error) {
        this.loadErrors.push(`No se pudo guardar el borrador: ${error.message}`);
        return false;
      }
    }
    getDraft() {
      try {
        const raw = this.storage.getItem(DRAFT_KEY);
        return raw ? Model.normalizeBuild(JSON.parse(raw), this.catalog) : null;
      } catch (error) {
        this.loadErrors.push(`No se pudo leer el borrador: ${error.message}`);
        return null;
      }
    }
    clearDraft() { try { this.storage.removeItem(DRAFT_KEY); } catch (error) { /* non-critical */ } }

    import(value) {
      let record;
      if (typeof value === "string") {
        const trimmed = value.trim();
        if (!trimmed) throw new Error("Pega un archivo JSON o un código de build.");
        if (trimmed.startsWith("{") || trimmed.startsWith("[")) record = JSON.parse(trimmed);
        else record = Model.decodeShare(trimmed);
      } else record = value;
      if (Array.isArray(record)) {
        if (record.length !== 1) throw new Error("Importa una build cada vez o usa un archivo con una sola build.");
        record = record[0];
      }
      const imported = Model.normalizeBuild(record, this.catalog);
      imported.id = Model.uid();
      imported.owner = "local";
      imported.author = imported.author || "Importado";
      imported.readOnly = false;
      imported.name = `${imported.name || "Build importada"} · importada`;
      imported.metadata = Object.assign({}, imported.metadata, { source: "import", dataStatus: "imported" });
      return this.save(imported, { force: true, allowInvalid: true });
    }

    export(build) { return JSON.stringify(Model.normalizeBuild(build, this.catalog), null, 2); }
    shareCode(build) { return Model.encodeShare(Model.normalizeBuild(build, this.catalog)); }
    sharedFromCode(code) { return Model.normalizeBuild(Model.decodeShare(code), this.catalog); }
  }

  return { BuildStore, BUILDS_KEY, DRAFT_KEY, memoryStorage, browserStorage };
});
