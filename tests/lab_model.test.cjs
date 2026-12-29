/* Run with: node tests/lab_model.test.cjs */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const Model = require(path.join(root, "web/assets/js/model.js"));
const { BuildStore, memoryStorage } = require(path.join(root, "web/assets/js/store.js"));
const catalog = JSON.parse(fs.readFileSync(path.join(root, "data/lab_catalog.json"), "utf8"));
const data = JSON.parse(fs.readFileSync(path.join(root, "data/builds.json"), "utf8"));

function makeBuild() {
  const hero = catalog.heroes[0];
  const trait = hero.traits[0];
  const build = Model.createBuild({ name: "Prueba áéíóú 🔥", hero, trait, slots: catalog.equipmentSlotTemplate });
  build.talents.pointsAvailable = 20;
  const skillRecord = catalog.skills.find(item => item.category === "active");
  const supportRecord = catalog.skills.find(item => item.category === "support");
  const skill = Model.skillFromName(skillRecord.name, 4, catalog);
  skill.supports.push(Model.supportFromName(supportRecord.name, 0, catalog));
  build.skills.push(skill);
  const tree = catalog.talentTrees[0];
  build.talents.trees.push({ id: tree.id, name: tree.name, nodes: [{ nodeId: tree.nodes[0].id, points: 2, kind: "node", status: "configured" }], coreTalents: [] });
  const base = catalog.equipment.bases[0];
  const item = {
    catalogId: base.id, name: "Base de prueba", baseName: base.name, baseId: base.id,
    type: base.type, slot: base.slot, rarity: "custom", level: 1, requiredLevel: null,
    baseStats: base.lines, implicit: [], corrosion: false, crafting: null,
    affixes: [{ id: "affix-test", text: "+10% Daño de prueba", corrodedText: "", tier: "3", value: 10, status: "configured" }],
    dataStatus: "user-configured",
  };
  build.equipment.items[base.slot === "ring" ? "ring1" : base.slot] = item;
  build.systems.kismets.push({ id: catalog.kismets[0].id, name: catalog.kismets[0].name, config: "Kismet de prueba", level: 1, catalogStatus: "linked" });
  build.systems.memories.push({ id: catalog.heroMemories[0].id, name: catalog.heroMemories[0].name, config: "Memoria de prueba", level: null, catalogStatus: "linked" });
  build.stats.modifiers.push({ id: "mod-test", stat: "Max Life", value: 25, mode: "flat", source: "Prueba" });
  build.crafting.push({ operation: "Reforzar", details: "Valor introducido manualmente", date: "2026-12-29", source: "user-entry" });
  return build;
}

function checkCatalog() {
  assert.equal(catalog.skills.length, 919);
  assert.equal(catalog.talentTrees.length, 30);
  assert.equal(catalog.equipment.bases.length, 627);
  assert.equal(catalog.equipment.legendaries.length, 337);
  assert.ok(catalog.kismets.length > 0);
  assert.ok(catalog.heroMemories.length > 0);
  assert.ok(catalog.followers.length > 0);
  assert.ok(Object.keys(catalog.affixTiers).length > 0);
  const crosser = catalog.equipment.legendaries.find(item => item.name === "Crosser");
  const ralph = catalog.equipment.legendaries.find(item => item.name === "Ralph's Dreadcrest");
  assert.equal(crosser.slot, "weapon");
  assert.equal(ralph.slot, "helmet");
  assert.equal(catalog.supportRulesStatus.unresolved > 0, true);
  for (const [active, supports] of Object.entries(catalog.supportRules)) {
    assert.ok(catalog.skills.some(item => item.name === active), `active rule missing: ${active}`);
    supports.forEach(name => assert.ok(catalog.skills.some(item => item.name === name), `support rule missing: ${name}`));
  }
  for (const group of [catalog.skills, catalog.talentTrees, catalog.equipment.bases, catalog.equipment.legendaries, catalog.kismets]) {
    assert.equal(new Set(group.map(item => item.id)).size, group.length, "catalog IDs must be unique");
  }
  console.log("OK catálogo versionado, IDs y reglas sin resolver");
}

function checkPersistenceAndSharing() {
  const storage = memoryStorage();
  const store = new BuildStore({ catalog, data: { builds: data }, storage });
  assert.equal(store.list().length, 6, "legacy community builds migrate");
  const build = makeBuild();
  const saved = store.save(build);
  assert.ok(saved.id);
  assert.equal(Model.validateBuild(saved, catalog).valid, true);
  const reloaded = new BuildStore({ catalog, data: { builds: data }, storage });
  const recovered = reloaded.get(saved.id);
  assert.ok(recovered, "saved build survives a new store instance");
  assert.equal(recovered.equipment.items[Object.keys(recovered.equipment.items)[0]].affixes[0].value, 10);
  assert.equal(recovered.stats.modifiers[0].value, 25);

  const code = reloaded.shareCode(recovered);
  const shared = reloaded.sharedFromCode(code);
  assert.equal(shared.name, recovered.name);
  assert.deepEqual(shared.skills, recovered.skills);
  assert.deepEqual(shared.equipment, recovered.equipment);
  assert.deepEqual(shared.talents, recovered.talents);
  assert.deepEqual(shared.systems, recovered.systems);
  assert.deepEqual(shared.crafting, recovered.crafting);
  assert.deepEqual(shared.stats.modifiers, recovered.stats.modifiers);

  const imported = reloaded.import(reloaded.export(recovered));
  assert.notEqual(imported.id, recovered.id);
  assert.equal(imported.readOnly, false);
  assert.ok(imported.name.includes("importada"));
  const duplicate = reloaded.duplicate(recovered.id);
  assert.notEqual(duplicate.id, recovered.id);
  assert.equal(duplicate.readOnly, false);
  const sections = Model.compareBuilds(recovered, duplicate);
  assert.ok(sections.some(section => section.id === "skills"));
  assert.ok(sections.some(section => section.id === "gear"));
  console.log("OK persistencia, migración, JSON, share exacto, duplicado y comparador");
}

function checkSlateIdentity() {
  const repeated = catalog.slates.find(record => catalog.slates.filter(other => other.id === record.id).length > 1 && new Set(catalog.slates.filter(other => other.id === record.id).map(other => other.effect)).size > 1);
  assert(repeated, "expected repeated slate IDs with different effects");
  const partial = Model.findSlate(catalog, { id: repeated.id, name: repeated.name });
  assert.equal(partial.record, null);
  assert.equal(partial.ambiguous, true);
  assert.equal(Model.findSystem(catalog, "divinitySlates", "Divinity Slate"), null);
  const exact = Model.findSlate(catalog, repeated, repeated.name);
  assert.equal(exact.record.effect, repeated.effect);
  const customName = Model.findSlate(catalog, { ...repeated, name: "Nombre de propuesta" }, repeated.name);
  assert.equal(customName.record.effect, repeated.effect);

  const legacy = {
    id: "slate-ambiguous-test", name: "Slate identity test", hero: "Rehan", trait: "Marksman",
    componentes: { divinity_slates: [{ id: repeated.id, name: repeated.name }] },
  };
  const migrated = Model.normalizeBuild(legacy, catalog).systems.divinitySlates[0];
  assert.equal(migrated.catalogStatus, "ambiguous");
  assert.equal(migrated.pool, undefined);
  assert.equal(migrated.kind, undefined);
  assert.equal(migrated.effect, undefined);
  const migratedExact = Model.normalizeBuild({ ...legacy, componentes: { divinity_slates: [repeated] } }, catalog).systems.divinitySlates[0];
  assert.equal(migratedExact.effect, repeated.effect);
  assert.equal(migratedExact.pool, repeated.pool);
  console.log("OK slate identity is composite and ambiguous IDs are not guessed");
}

function checkValidation() {
  const build = makeBuild();
  build.skills = Array.from({ length: 6 }, () => Model.skillFromName(catalog.skills.find(item => item.category === "active").name, 1, catalog));
  const result = Model.validateBuild(build, catalog);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(error => error.includes("5")));
  console.log("OK validación de límites del modelo");
}

checkCatalog();
checkPersistenceAndSharing();
checkSlateIdentity();
checkValidation();
console.log("TODOS LOS TESTS DEL LABORATORIO PASARON");
