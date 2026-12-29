const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const web = path.join(root, 'web');
const catalog = require(path.join(root, 'data/lab_catalog.json'));
const reference = require(path.join(root, 'data/reference_assets.json'));
const Model = require(path.join(web, 'assets/js/model.js'));
const Store = require(path.join(web, 'assets/js/store.js'));
const Designer = require(path.join(web, 'assets/js/designer.js'));
require(path.join(web, 'assets/js/assets.js'));
const { AssetRegistry } = globalThis.TLI_Assets;
const registry = new AssetRegistry(catalog, require(path.join(root, 'data/asset_manifest.json')), {}, reference);

function existsAsset(result, label) {
  assert(result && result.src, `${label}: no local asset`);
  assert(result.src.startsWith('assets/'), `${label}: unsafe path ${result.src}`);
  assert(fs.existsSync(path.join(web, result.src)), `${label}: missing ${result.src}`);
  return result;
}
function checkGroup(label, records, resolve) {
  records.forEach((record, index) => existsAsset(resolve(record), `${label}[${index}]`));
  console.log(`OK ${label}: ${records.length}/${records.length}`);
}

checkGroup('skills/supports', catalog.skills, record => registry.resolveSkill(record));
checkGroup('hero traits', catalog.heroes.flatMap(hero => hero.traits.map(trait => ({ hero, trait }))), value => registry.resolveHero(value.hero, value.trait));
checkGroup('trait nodes', catalog.heroes.flatMap(hero => hero.traits.flatMap(trait => trait.nodes.map(node => ({ hero, trait, node })))), value => registry.resolveTrait(value.node, value.hero, value.trait));
checkGroup('tree nodes', catalog.talentTrees.flatMap(tree => tree.nodes.map(node => ({ tree, node }))), value => registry.resolveTalent(value.node, value.tree));
checkGroup('core talents', catalog.talentTrees.flatMap(tree => tree.coreTalents.map(node => ({ tree, node }))), value => registry.resolveTalent(value.node, value.tree));
checkGroup('legendaries', catalog.equipment.legendaries, record => registry.resolveItem(record, record));
checkGroup('bases', catalog.equipment.bases, record => registry.resolveItem(record, record));
checkGroup('pactspirits', catalog.pactspirits, record => registry.resolveSystem('pactspirits', record));
checkGroup('kismets', catalog.kismets, record => registry.resolveSystem('kismets', record));
checkGroup('followers', catalog.followers, record => registry.resolveSystem('followers', record));
checkGroup('hero memories', catalog.heroMemories, record => registry.resolveSystem('memories', record));

const hero = catalog.heroes[0];
const trait = hero.traits[0];
const genericPortraitRegistry = new AssetRegistry(catalog, require(path.join(root, 'data/asset_manifest.json')), {}, {
  heroPortraits: { [hero.id]: reference.heroPortraits[hero.id] },
});
const genericPortrait = genericPortraitRegistry.resolveHero(hero, trait);
assert.equal(genericPortrait.status, 'local-hero-fallback');
assert.equal(genericPortrait.isFallback, true);
console.log('OK missing trait portraits use an explicit hero fallback');

let exactSlates = 0;
let fallbackSlates = 0;
catalog.slates.forEach((record, index) => {
  const result = existsAsset(registry.resolveSlate(record), `slate[${index}]`);
  if (result.isFallback) fallbackSlates += 1;
  else exactSlates += 1;
});
assert.equal(exactSlates, reference.slateCoverage.exact);
assert.equal(fallbackSlates, reference.slateCoverage.fallback);
assert.equal(catalog.slates.length, reference.slateRecords.length);
assert.equal(new Set(catalog.slates.map(record => [record.id, record.pool, record.kind, record.effect].join('\u0000'))).size, catalog.slates.length);
console.log(`OK slates: ${catalog.slates.length}/${catalog.slates.length} (${exactSlates} exact, ${fallbackSlates} explicit fallback)`);

// A partial legacy record must not select one of several same-ID effects.
const repeated = catalog.slates.find(record => catalog.slates.filter(other => other.id === record.id).length > 1 && new Set(catalog.slates.filter(other => other.id === record.id).map(other => other.effect)).size > 1);
assert(repeated, 'expected a repeated slate ID fixture');
const ambiguous = registry.resolveSlate({ id: repeated.id, name: repeated.name });
assert.equal(ambiguous.src, null);
assert.equal(ambiguous.status, 'ambiguous-record');
const exactSlateAsset = registry.resolveSlate(repeated);
const customNameAsset = registry.resolveSlate({ ...repeated, name: 'Nombre de propuesta' });
assert(exactSlateAsset.src && customNameAsset.src);
assert.equal(customNameAsset.src, exactSlateAsset.src);
const normalizedEffectAsset = registry.resolveSlate({ ...repeated, effect: `${repeated.effect} (max active divinity: 2)` });
assert.equal(normalizedEffectAsset.src, exactSlateAsset.src);
console.log('OK repeated slate IDs are not guessed; complete identities resolve consistently');

for (const tree of catalog.talentTrees) {
  const ids = new Set(tree.nodes.map(node => node.id));
  for (const link of tree.links) {
    assert(ids.has(link.from) && ids.has(link.to), `bad link in ${tree.name}`);
  }
}
console.log('OK talent links resolve to catalog nodes');

const storage = Store.memoryStorage();
const store = new Store.BuildStore({ catalog, data: { builds: [] }, storage });
for (const goal of Designer.GOALS) {
  const build = Designer.generate(catalog, { goal: goal.id, salt: 'persistent-assets-test' });
  const validation = Model.validateBuild(build, catalog);
  assert.deepEqual(validation.errors, [], `${goal.id}: ${validation.errors.join(' ')}`);
  assert.equal(Model.talentSpent(build), 32);
  assert(build.systems.divinitySlates[0].effect, `${goal.id}: slate identity missing`);
  const saved = store.save(build, { force: true, preserveReadOnly: true });
  const code = store.shareCode(saved);
  const shared = store.sharedFromCode(code);
  assert.equal(shared.systems.divinitySlates[0].effect, saved.systems.divinitySlates[0].effect);
  assert.equal(JSON.parse(store.export(saved)).systems.divinitySlates[0].pool, saved.systems.divinitySlates[0].pool);
}
console.log('OK five designer goals, validation, export and share round-trip');
assert.equal(registry.report().localReferenceFiles, reference.files.length);
console.log('TODOS LOS TESTS DE ASSETS PASARON');
