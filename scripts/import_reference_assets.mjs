#!/usr/bin/env node
/**
 * Import the local artwork/catalog references from TomSelleck09/TLI-Dummy-Lab.
 *
 * Usage: node scripts/import_reference_assets.mjs /ruta/a/TLI-Dummy-Lab
 *
 * The reference repository is MIT-licensed for code. Its README explicitly
 * reserves game names, art and data for their respective owners. This script
 * records that distinction; it does not assert a license for game artwork.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { execFileSync } from "node:child_process";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const referenceDir = path.resolve(process.argv[2] || "");
if (!referenceDir || !fs.existsSync(path.join(referenceDir, "src/assets/tli"))) {
  throw new Error("Indica el directorio extraído de TomSelleck09/TLI-Dummy-Lab.");
}

const sourceRoot = path.join(referenceDir, "src/assets/tli");
const targetRoot = path.join(ROOT, "web/assets/reference/tli");
const dataRoot = path.join(ROOT, "data");
let copiedFiles = [];

const normalize = (value) => String(value == null ? "" : value)
  .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  .toLowerCase().replace(/['’]/g, "")
  .replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
const stem = (value) => normalize(path.basename(String(value || "")).replace(/\.[^.]+$/, ""));
const localPath = (value) => {
  if (!value) return null;
  const marker = "src/assets/";
  const index = String(value).indexOf(marker);
  if (index < 0) return null;
  return `assets/reference/${String(value).slice(index + marker.length)}`;
};
const existingLocalPath = (value) => {
  const converted = localPath(value);
  return converted && fs.existsSync(path.join(ROOT, "web", converted)) ? converted : null;
};
const add = (map, key, value) => {
  const normalized = normalize(key);
  if (normalized && value && !map[normalized]) map[normalized] = value;
};
const addAlias = (map, key, value) => {
  const normalized = normalize(key);
  if (normalized && value && !map[normalized]) map[normalized] = value;
};

function copyFile(relative) {
  const source = path.join(sourceRoot, relative);
  const target = path.join(targetRoot, relative);
  if (!fs.existsSync(source) || !fs.statSync(source).isFile()) return;
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.copyFileSync(source, target);
  copiedFiles.push(`assets/reference/tli/${relative.split(path.sep).join("/")}`);
}
function copyTree(relative) {
  if (relative === "slates/game-captures" || relative.startsWith("slates/game-captures/")) return;
  const directory = path.join(sourceRoot, relative);
  if (!fs.existsSync(directory)) return;
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const child = path.join(relative, entry.name);
    if (entry.isDirectory()) copyTree(child);
    else if (entry.isFile()) copyFile(child);
  }
}

// Keep the complete icon catalog, but omit the 27 MB of captured slate screens.
// Those captures are not needed for the build inspector and would dominate the repo.
for (const entry of fs.readdirSync(sourceRoot, { withFileTypes: true })) {
  if (entry.isFile()) copyFile(entry.name);
}
// Explicitly remove a previous import's large capture directory, if present.
fs.rmSync(path.join(targetRoot, "slates/game-captures"), { recursive: true, force: true });
copiedFiles = copiedFiles.filter(file => !file.includes("/slates/game-captures/"));
for (const directory of [
  "catalog", "catalogue", "heroes", "hero-traits", "gear", "pactspirits",
  "pact-nodes", "followers", "kismets", "slates/gods",
]) copyTree(directory);
copyTree("slates");

const importModule = async (relative) => import(pathToFileURL(path.join(referenceDir, relative)).href);
const [
  { refdataSkillCatalogSs13, refdataSupportCatalogSs13 },
  { heroCatalogSs13 },
  { allHeroTraitsSs13 },
  { allProfessionTalentCatalogueSs13 },
  { legendaryGearSs13 },
  { rareBaseItemsSs13 },
  { pactspiritCatalogSs13 },
  { kismetCatalogSs13 },
  { followers },
  { tliArt },
  { etherealPrismIcons },
  { divinitySlateTreeFamiliesSs13 },
  { netherKingNodesSs14 },
  { newGodTalentsSs14 },
] = await Promise.all([
  importModule("src/data/catalogs/refdata-ss13.js"),
  importModule("src/data/heroes/hero-catalog-ss13.js"),
  importModule("src/data/heroes/all-hero-traits-ss13.generated.js"),
  importModule("src/data/talents/all-profession-trees-ss13.generated.js"),
  importModule("src/data/gear/legendary-gear-ss13.generated.js"),
  importModule("src/data/gear/rare-base-items-ss13.generated.js"),
  importModule("src/data/pacts/pactspirit-catalog-ss13.js"),
  importModule("src/data/pacts/kismet-catalog-ss13.js"),
  importModule("src/data/followers/followers.generated.js"),
  importModule("src/data/assets/tli-art.js"),
  importModule("src/prism-icons.js"),
  importModule("src/data/divinity-slate-affixes-ss13.js"),
  importModule("src/data/nether-king-nodes-ss14.generated.js"),
  importModule("src/data/slates/new-god-talents-ss14.js"),
]);

const currentCatalog = JSON.parse(fs.readFileSync(path.join(dataRoot, "lab_catalog.json"), "utf8"));
const skills = {};
const heroes = {};
const traits = {};
const heroPortraits = {};
const traitIcons = {};
const trees = {};
const gear = {};
const pactspirits = {};
const kismets = {};
const followersByName = {};
const heroMemories = {};
const slates = {};
const byBasename = {};

for (const record of [...refdataSkillCatalogSs13, ...refdataSupportCatalogSs13]) {
  add(skills, record.name, localPath(record.icon));
}
// Some current records omit the reference's Tartarus prefix. Keep the exact
// name first, then add only non-conflicting aliases.
for (const record of [...refdataSkillCatalogSs13, ...refdataSupportCatalogSs13]) {
  addAlias(skills, String(record.name || "").replace(/^Tartarus:\s*/i, ""), localPath(record.icon));
}

// The reference also maintains a small, explicit artwork override table.
// Prefer those curated paths when the corresponding file was copied locally;
// never turn a remote URL into a silently loaded image.
for (const [name, image] of Object.entries({ ...(tliArt.skills || {}), ...(tliArt.supports || {}) })) {
  const local = existingLocalPath(image);
  if (local) skills[normalize(name)] = local;
}

// The curated SS14 catalog includes Origin/Precise variants of the same
// reference skills. Map those variants to the base artwork, while retaining
// the original record name as the key. This avoids generic effect icons.
const skillAlias = (name) => {
  const withoutLevel = String(name || "").replace(/\s+\([^)]*\)\s*$/, "").replace(/\s+(?:I|II|III|IV|V)$/i, "");
  const withoutPrefix = withoutLevel.replace(/^(?:Origin Tartarus|Tartarus|Precise|Module):\s*/i, "");
  const key = normalize(withoutPrefix);
  if (key === "bond_of_archery" && skills.archery_bond) return skills.archery_bond;
  return skills[key] || null;
};
const skillCoverage = { total: currentCatalog.skills.length, resolved: 0, missing: [] };
for (const record of currentCatalog.skills) {
  const image = skills[normalize(record.name)] || skillAlias(record.name);
  if (image) {
    skills[normalize(record.name)] = image;
    skillCoverage.resolved += 1;
  } else skillCoverage.missing.push(record.name);
}

for (const hero of heroCatalogSs13) {
  const image = localPath(hero.image);
  add(heroes, hero.id, image);
  add(heroes, `${hero.name} ${hero.trait}`, image);
  add(heroes, `${hero.name}-${hero.trait}`, image);
  const traitRecords = (allHeroTraitsSs13[hero.id] && allHeroTraitsSs13[hero.id].traits) || [];
  traitRecords.forEach((trait, index) => {
    const icon = localPath(trait.icon);
    add(traits, `${hero.id}:${index}`, icon);
    add(traits, `${hero.id}:${trait.name}`, icon);
    add(traits, `${hero.name} ${hero.trait} ${trait.name}`, icon);
  });
}

// Resolve the current catalog's hero/trait IDs to the reference portraits and
// trait-node icons. The reference stores one portrait per hero + trait, while
// the curated catalog stores one hero with several traits.
const heroCoverage = { total: 0, resolved: 0, missing: [] };
for (const currentHero of currentCatalog.heroes || []) {
  const shortName = currentHero.shortName || String(currentHero.name || "").split(" ").pop();
  for (const currentTrait of currentHero.traits || []) {
    heroCoverage.total += 1;
    const referenceHero = heroCatalogSs13.find(item =>
      normalize(item.name) === normalize(shortName) && normalize(item.trait) === normalize(currentTrait.name));
    if (!referenceHero) {
      heroCoverage.missing.push(`${currentHero.name} / ${currentTrait.name}`);
      continue;
    }
    const portrait = localPath(referenceHero.image);
    heroPortraits[`${currentHero.id}:${currentTrait.id}`] = portrait;
    heroPortraits[currentHero.id] = heroPortraits[currentHero.id] || portrait;
    heroCoverage.resolved += 1;
    const referenceTraits = (allHeroTraitsSs13[referenceHero.id] && allHeroTraitsSs13[referenceHero.id].traits) || [];
    (currentTrait.nodes || []).forEach((node, index) => {
      const referenceTrait = referenceTraits[index];
      if (!referenceTrait) return;
      const icon = localPath(referenceTrait.icon);
      traitIcons[`${currentHero.id}:${currentTrait.id}:${node.id}`] = icon;
      traitIcons[`${currentHero.id}:${currentTrait.id}:${index}`] = icon;
      traitIcons[`${currentHero.id}:${currentTrait.id}:${node.requiredLevel}`] = icon;
    });
  }
}

for (const [name, tree] of Object.entries(allProfessionTalentCatalogueSs13)) {
  const nodeRecords = (tree.nodes || []).map(node => ({
    coordinate: node.coordinate || null,
    type: node.type || null,
    name: node.name || node.type || "Talent",
    description: node.description || "",
    icon: localPath(node.icon),
  }));
  const coreRecords = (tree.coreTalents || []).map(core => ({
    name: core.name,
    description: core.description || "",
    requiredPoints: core.unlockPoints == null ? null : core.unlockPoints,
    icon: localPath(core.icon),
  }));
  trees[normalize(name)] = {
    emblem: localPath(tree.emblem),
    nodes: Object.fromEntries(nodeRecords.filter(node => node.coordinate).map(node => [node.coordinate.join(","), node.icon])),
    core: Object.fromEntries(coreRecords.map(core => [normalize(core.name), core.icon])),
    nodeRecords,
    coreRecords,
    edges: tree.edges || [],
  };
}

// Apply only explicit reference overrides whose files are present locally.
// Coordinates remain the key; no name-based talent fusion is performed.
for (const [name, image] of Object.entries(tliArt.talentPanels || {})) {
  const tree = trees[normalize(name)]; const local = existingLocalPath(image);
  if (tree && local) tree.emblem = local;
}
for (const [name, coordinates] of Object.entries(tliArt.talents || {})) {
  const tree = trees[normalize(name)]; if (!tree) continue;
  for (const [coordinate, image] of Object.entries(coordinates || {})) {
    const local = existingLocalPath(image);
    if (local && tree.nodes[coordinate]) {
      tree.nodes[coordinate] = local;
      const record = tree.nodeRecords.find(node => (node.coordinate || []).join(",") === coordinate);
      if (record) record.icon = local;
    }
  }
}

// Divinity slate records are an effect catalog, not a board layout. Match
// artwork only within the same reference pool and by the complete effect;
// retain an explicit pool/type fallback when the source has no exact node art.
// The old catalog has repeated IDs for repeated names, so the record key also
// carries pool/kind/effectKey instead of relying on id alone.
const effectKey = (value) => normalize(String(value || "").replace(/\(max active divinity:\s*\d+\)/gi, ""))
  .replace(/_point_s(?=_|$)/g, "_point").replace(/_points(?=_|$)/g, "_point")
  .replace(/_stack_s(?=_|$)/g, "_stack").replace(/_(\d+(?:\.\d+)?)_s(?=_|$)/g, "_$1s");
const treeByKey = new Map(Object.entries(allProfessionTalentCatalogueSs13).map(([name, tree]) => [normalize(name), { name, tree }]));
const godForTree = {};
for (const [god, names] of Object.entries(divinitySlateTreeFamiliesSs13 || {})) {
  for (const name of names || []) godForTree[normalize(name)] = god;
}
const godArt = {
  "God of Might": "src/assets/tli/slates/gods/might/UI_TalantNG_Z1_0_Icon_Str_112.webp",
  "Goddess of Hunting": "src/assets/tli/slates/gods/hunting/UI_TalantNG_Z1_0_Icon_Agi_112.webp",
  "Goddess of Knowledge": "src/assets/tli/slates/gods/knowledge/UI_TalantNG_Z1_0_Icon_Int_112.webp",
  "God of War": "src/assets/tli/slates/gods/war/UI_TalantNG_Z1_0_Icon_SA_112.webp",
  "Goddess of Deception": "src/assets/tli/slates/gods/deception/UI_TalantNG_Z1_0_Icon_AI_112.webp",
  "God of Machines": "src/assets/tli/slates/gods/machines/UI_TalantNG_Z1_0_Icon_SI_112.webp",
};
const prismByName = Object.fromEntries(Object.entries(etherealPrismIcons || {}).map(([name, image]) => [normalize(name), existingLocalPath(image)]));
const newGodNames = new Set((newGodTalentsSs14 || []).map(record => normalize(record.name)));
const netherNodes = netherKingNodesSs14 || [];
const slateRecords = [];
const slateCoverage = { total: (currentCatalog.slates || []).length, resolved: 0, exact: 0, fallback: 0, missing: 0, ambiguous: 0, missingRecords: [], ambiguousRecords: [] };
for (const record of currentCatalog.slates || []) {
  const poolEntry = treeByKey.get(normalize(record.pool));
  const candidates = poolEntry ? [
    ...(poolEntry.tree.nodes || []).map(node => ({ effect: node.description || "", name: node.name || node.type || "Talent", kind: "node", path: existingLocalPath(node.icon), reference: node.icon || null })),
    ...(poolEntry.tree.coreTalents || []).map(core => ({ effect: core.description || "", name: core.name, kind: "core", path: existingLocalPath(core.icon), reference: core.icon || null })),
  ] : [];
  let exact = candidates.filter(candidate => candidate.path && effectKey(candidate.effect) === effectKey(record.effect));
  let match = null;
  if (exact.length && new Set(exact.map(candidate => candidate.path)).size === 1) {
    match = { path: exact[0].path, status: "local-exact-effect", match: "pool-effect", reference: exact[0].reference, note: `Icono local del nodo/core de ${poolEntry.name}, emparejado por efecto completo.` };
  } else if (!exact.length && record.kind === "core") {
    const named = candidates.filter(candidate => candidate.path && candidate.kind === "core" && normalize(candidate.name) === normalize(record.name));
    if (named.length && new Set(named.map(candidate => candidate.path)).size === 1) {
      match = { path: named[0].path, status: "local-exact-name", match: "pool-core-name", reference: named[0].reference, note: `Icono local del core talent de ${poolEntry.name}, emparejado por nombre.` };
    }
  } else if (exact.length) {
    slateCoverage.ambiguous += 1;
    slateCoverage.ambiguousRecords.push(`${record.pool} / ${record.name} / ${record.effect}`);
  }

  if (!match && record.pool === "Other") {
    const path = prismByName[normalize(record.name)];
    if (path) match = { path, status: "local-prism-reference", match: "ethereal-prism-name", reference: etherealPrismIcons[record.name] || null, note: "Icono local de Ethereal Prism importado por nombre; no se infiere un nodo de árbol." };
  }
  if (!match && record.pool === "New God") {
    const path = existingLocalPath("src/assets/tli/slates/pedigree-of-gods.webp");
    if (path) {
      const isCore = record.kind === "core" && newGodNames.has(normalize(record.name));
      match = { path, status: isCore ? "local-new-god-core" : "local-type-fallback", match: isCore ? "new-god-core-name" : "new-god-type", reference: "src/assets/tli/slates/pedigree-of-gods.webp", note: isCore ? "Arte local de Pedigree of Gods; el nombre del New God se contrasta con newGodTalentsSs14, pero la referencia no publica un icono individual." : "Fallback explícito de Pedigree of Gods para el pool New God; no es arte individual del efecto." };
    }
  }
  if (!match && record.pool === "Nether King") {
    const nodes = netherNodes.filter(node => effectKey(node.effect) === effectKey(record.effect));
    const path = existingLocalPath("src/assets/tli/slates/nether-king-judgment-cell.webp");
    if (nodes.length && path) match = { path, status: "local-type-fallback", match: "nether-king-effect", reference: nodes[0].id, note: "Fallback explícito de celda Nether King; la referencia no publica un icono individual por nodo y el pool no conserva el tipo de slate." };
  }
  if (!match && poolEntry) {
    const god = godForTree[normalize(poolEntry.name)];
    const path = godArt[god] && existingLocalPath(godArt[god]);
    if (path) match = { path, status: exact.length ? "ambiguous-fallback" : "local-pool-fallback", match: "pool-slate-fallback", reference: godArt[god], note: exact.length ? "Hay varios iconos posibles para el mismo efecto; se muestra el slate del pool sin elegir un nodo ambiguo." : "Fallback explícito del slate del pool; no hay un nodo exacto con el efecto completo en la referencia." };
  }
  const entry = {
    id: record.id, pool: record.pool, name: record.name, kind: record.kind, effectKey: effectKey(record.effect),
    path: match ? match.path : null, status: match ? match.status : "missing", match: match ? match.match : null,
    reference: match ? match.reference || null : null, note: match ? match.note : "No hay un icono local verificado para este registro; se conserva el fallback de inicial.",
  };
  slateRecords.push(entry);
  if (entry.path) slateCoverage.resolved += 1;
  if (["local-exact-effect", "local-exact-name", "local-prism-reference"].includes(entry.status)) slateCoverage.exact += 1;
  else if (entry.path) slateCoverage.fallback += 1;
  else { slateCoverage.missing += 1; slateCoverage.missingRecords.push(`${record.pool} / ${record.name} / ${record.effect}`); }
}

for (const record of [...legendaryGearSs13, ...rareBaseItemsSs13]) {
  add(gear, record.name, localPath(record.icon));
  add(gear, record.id, localPath(record.icon));
}
for (const record of pactspiritCatalogSs13) {
  add(pactspirits, record.name, localPath(record.icon));
  addAlias(pactspirits, String(record.name || "").split(" - ")[0], localPath(record.icon));
}
for (const record of kismetCatalogSs13) {
  add(kismets, record.name, localPath(record.icon));
  addAlias(kismets, String(record.name || "").replace(/^Kismet:\s*/i, ""), localPath(record.icon));
  addAlias(kismets, String(record.name || "").replace(/^Micro Fate:\s*/i, ""), localPath(record.icon));
}
for (const record of followers) {
  const image = localPath(record.portrait);
  add(followersByName, record.id, image);
  add(followersByName, record.name, image);
  add(followersByName, record.species, image);
  add(followersByName, record.displayName, image);
}

// Hero memory types have explicit gear artwork in the reference. Keep the
// mapping separate from gear so a memory is never confused with a weapon or
// another item with a similar name.
const memoryArt = {
  memory_of_origin: "src/assets/tli/gear/Memory_Origin.webp",
  memory_of_discipline: "src/assets/tli/gear/Memory_Discipline.webp",
  memory_of_progress: "src/assets/tli/gear/Memory_Progress.webp",
};
const heroMemoryCoverage = { total: (currentCatalog.heroMemories || []).length, resolved: 0, missing: [] };
for (const record of currentCatalog.heroMemories || []) {
  const image = existingLocalPath(memoryArt[normalize(record.name)]);
  if (image) {
    heroMemories[normalize(record.name)] = image;
    heroMemories[normalize(record.id)] = image;
    heroMemoryCoverage.resolved += 1;
  } else heroMemoryCoverage.missing.push(record.name);
}

// Index every copied file by its basename for imageReference-based records.
// Prefer catalog/catalogue entries when duplicate filenames exist.
const priority = (file) => file.includes("/catalog/") ? 0 : file.includes("/catalogue/") ? 1 : file.includes("/gear/") ? 2 : 3;
for (const file of copiedFiles) {
  const key = stem(file);
  const previous = byBasename[key];
  if (!previous || priority(file) < priority(previous)) byBasename[key] = file;
  if (file.includes("/slates/")) add(slates, stem(file), file);
}

const commit = execFileSync("git", ["-C", referenceDir, "rev-parse", "HEAD"], { encoding: "utf8" }).trim();
const manifest = {
  schemaVersion: 1,
  source: {
    repository: "https://github.com/TomSelleck09/TLI-Dummy-Lab",
    commit,
    codeLicense: "MIT",
    artworkNote: "Game names, art and data belong to their respective owners. Copied for an unofficial fan-made laboratory; no artwork license is asserted.",
  },
  files: [...new Set(copiedFiles)].sort(),
  skills,
  skillCoverage,
  heroes,
  heroPortraits,
  heroCoverage,
  traits,
  traitIcons,
  trees,
  gear,
  pactspirits,
  kismets,
  followers: followersByName,
  heroMemories,
  heroMemoryCoverage,
  slates,
  slateRecords,
  slateCoverage,
  coreTalents: Object.fromEntries(Object.entries(tliArt.coreTalents || {}).map(([name, image]) => [normalize(name), existingLocalPath(image)]).filter(([, image]) => image)),
  byBasename,
};
fs.mkdirSync(dataRoot, { recursive: true });
fs.writeFileSync(path.join(dataRoot, "reference_assets.json"), `${JSON.stringify(manifest, null, 2)}\n`);
const license = path.join(referenceDir, "LICENSE");
if (fs.existsSync(license)) fs.copyFileSync(license, path.join(ROOT, "licenses/TLI-Dummy-Lab-MIT.txt"));
console.log(`[OK] ${manifest.files.length} local reference assets copied`);
console.log(`[OK] ${Object.keys(skills).length} skill/support names, ${Object.keys(heroes).length} hero aliases, ${Object.keys(trees).length} talent trees`);
console.log(`[OK] data/reference_assets.json (source ${commit})`);
