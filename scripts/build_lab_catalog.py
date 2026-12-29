#!/usr/bin/env python3
"""Build the curated, versioned catalog used by the Infinite Build Laboratory.

The source snapshot is a public community dataset (TorchOfBuilding, GPL-3.0).
Only factual data and image *references* are imported; game artwork is not
redistributed by this script. Run with --vendor-dir pointing at the extracted
TorchOfBuilding repository. Local effect-icon references come from the separate
aclinia/torchlight-of-building MIT snapshot; see docs/RECURSOS_Y_DATOS.md.

The generated JSON is committed so the static site has no runtime dependency
on GitHub or on a scraper. See docs/RECURSOS_Y_DATOS.md for provenance.
"""
from __future__ import annotations

import argparse
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def load(path: Path):
    with path.open(encoding="utf-8") as handle:
        return json.load(handle)


def dump(path: Path, value) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8") as handle:
        json.dump(value, handle, ensure_ascii=False, indent=2)
        handle.write("\n")


def slug(value: str) -> str:
    value = value.strip().lower().replace("'", "")
    value = re.sub(r"[^a-z0-9]+", "_", value).strip("_")
    return value or "unnamed"


def clean_lines(value) -> list[str]:
    if not isinstance(value, list):
        return []
    result = []
    for line in value:
        if isinstance(line, str) and line.strip():
            result.append(line.strip())
        elif isinstance(line, list):
            result.extend(clean_lines(line))
    return result


def level_view(level: dict) -> dict:
    # Keep the level text and the explicitly supplied numeric effectiveness.
    # Do not infer values that are absent from the source record.
    result = {
        "level": level.get("level"),
        "text": clean_lines(level.get("text", [])),
    }
    if not result["text"] and "affix" in level:
        result["text"] = clean_lines(level.get("affix", []))
    for key in ("added_damage_effectiveness", "damage_effectiveness", "cast_speed", "mana_cost"):
        if key in level:
            result[key] = level[key]
    return result


def image_index(images: dict):
    """Index the source image references without downloading game artwork."""
    result = {}
    for entry in images.get("board_icons", []):
        result[("board", entry.get("slug"))] = entry.get("image")
    for entry in images.get("core_talents", []):
        result[("core", entry.get("board"), entry.get("name"))] = entry.get("image")
    for entry in images.get("nodes", []):
        result[("node", entry.get("board"), entry.get("col"), entry.get("row"))] = entry.get("image")
    for entry in images.get("gear", []):
        result[("gear", entry.get("name"))] = entry.get("image")
        result[("gear-slug", entry.get("slug"))] = entry.get("image")
    for entry in images.get("gear_bases", []):
        result[("base", entry.get("name"))] = entry.get("image")
        result[("base-slug", entry.get("slug"))] = entry.get("image")
    for entry in images.get("heroes", []):
        result[("hero", entry.get("slug"))] = entry.get("image")
    for entry in images.get("pactspirits", []):
        result[("pact", entry.get("name"))] = entry.get("image")
    for entry in images.get("slates", []):
        result[("slate", entry.get("name"))] = entry.get("image")
    for entry in images.get("followers", []):
        result[("follower", entry.get("name"))] = entry.get("image")
    return result


def build_skills(vendor: dict, iconos: dict) -> list[dict]:
    known_icons = iconos.get("skills", {})
    result = []
    for name, record in vendor.items():
        tags = record.get("tags") or []
        category = record.get("category") or ("support" if "Support" in tags else "passive")
        levels = [level_view(level) for level in record.get("levels", [])]
        # Support cards have many repeated levels in some sources. Keep every
        # level for active/passive cards and the endpoints for support cards;
        # the full source remains available through the provenance script.
        if category == "support" and len(levels) > 2:
            endpoints = {1, 20, len(levels)}
            levels = [level for level in levels if level.get("level") in endpoints]
        result.append({
            "id": record.get("slug") or slug(name),
            "gameId": record.get("id"),
            "name": name,
            "slug": record.get("slug") or slug(name),
            "season": "SS14",
            "category": category,
            "tags": tags,
            "stats": record.get("stats") or {},
            "description": record.get("description") or [],
            "restriction": record.get("restriction") or "",
            "levels": levels,
            "levelCount": len(record.get("levels", [])),
            "icon": known_icons.get(name),
            "imageReference": None,
            "source": "TorchOfBuilding/data/json/skills.json",
            "dataStatus": "community-ss14",
        })
    return sorted(result, key=lambda item: (item["category"], item["name"].lower()))


def build_talents(boards: list[dict], images: dict) -> list[dict]:
    index = image_index(images)
    result = []
    for board in boards:
        board_slug = board.get("slug") or slug(board.get("name", "tree"))
        nodes = []
        for node in board.get("nodes", []):
            col, row = node.get("col"), node.get("row")
            node_id = f"{board_slug}:{col}:{row}"
            nodes.append({
                "id": node_id,
                "col": col,
                "row": row,
                "requiredPoints": node.get("required_points"),
                "maxPoints": node.get("max_points"),
                "type": node.get("type"),
                "name": node.get("name") or "Talent",
                "mods": clean_lines(node.get("mods", [])),
                "prophecyMods": clean_lines(node.get("prophecy_mods", [])),
                "imageReference": index.get(("node", board_slug, col, row)),
                "icon": None,
            })
        links = []
        for link in board.get("links", []):
            if len(link.get("from", [])) == 2 and len(link.get("to", [])) == 2:
                links.append({
                    "from": f"{board_slug}:{link['from'][0]}:{link['from'][1]}",
                    "to": f"{board_slug}:{link['to'][0]}:{link['to'][1]}",
                })
        cores = []
        for core in board.get("core_talents", []):
            name = core.get("name") or "Core Talent"
            cores.append({
                "id": f"{board_slug}:core:{slug(name)}",
                "name": name,
                "requiredPoints": core.get("required_points"),
                "mods": clean_lines(core.get("mods", [])),
                "imageReference": index.get(("core", board_slug, name)),
                "icon": None,
            })
        result.append({
            "id": board_slug,
            "name": board.get("name") or board_slug.replace("_", " "),
            "season": "SS14-reference",
            "nodes": nodes,
            "links": links,
            "coreTalents": cores,
            "imageReference": index.get(("board", board_slug)),
            "source": "TorchOfBuilding/data/json/talent_boards.json",
            "dataStatus": "structure-from-community-source",
        })
    return result


def slot_for_type(item_type: str) -> str:
    value = item_type.lower()
    if "helmet" in value:
        return "helmet"
    if "chest" in value:
        return "chest"
    if "glove" in value:
        return "gloves"
    if "boot" in value or "shoe" in value:
        return "boots"
    if "belt" in value:
        return "belt"
    if "ring" in value:
        return "ring"
    if "amulet" in value or "necklace" in value:
        return "amulet"
    if "shield" in value:
        return "offhand"
    if any(weapon in value for weapon in ("sword", "hammer", "axe", "wand", "rod", "scepter", "cane", "staff", "cudgel", "pistol", "bow", "crossbow", "musket", "cannon", "claw", "dagger")):
        return "weapon"
    return "unknown"


def type_from_image_reference(reference: str | None) -> str | None:
    """Read only unambiguous equipment keywords in a source asset filename."""
    if not reference:
        return None
    value = reference.lower()
    patterns = [
        ("2hsword", "Two-Handed Sword"), ("2hhammer", "Two-Handed Hammer"),
        ("2haxe", "Two-Handed Axe"), ("1hsword", "One-Handed Sword"),
        ("1hmace", "One-Handed Hammer"), ("1haxe", "One-Handed Axe"),
        ("weapon_wand", "Wand"), ("weapon_rod", "Rod"), ("weapon_scepter", "Scepter"),
        ("weapon_cane", "Cane"), ("weapon_staff", "Tin Staff"), ("weapon_cudgel", "Cudgel"),
        ("weapon_pistol", "Pistol"), ("weapon_bow", "Bow"), ("weapon_crossbow", "Crossbow"),
        ("weapon_musket", "Musket"), ("weapon_firecannon", "Fire Cannon"),
        ("weapon_claw", "Claw"), ("weapon_dagger", "Dagger"), ("weapon_shield", "Shield"),
        ("helmet", "Helmet"), ("shoes", "Boots"), ("gloves", "Gloves"),
        ("belt", "Belt"), ("ring", "Ring"), ("amulet", "Necklace"),
    ]
    for needle, item_type in patterns:
        if needle in value:
            return item_type
    return None


def build_equipment(gear_types: dict, legendaries: dict, images: dict) -> dict:
    index = image_index(images)
    bases = []
    used_base_ids = set()
    for item_type, group in gear_types.items():
        for base in group.get("bases", []):
            name = base.get("name") or "Base"
            base_slug = base.get("slug") or slug(name)
            base_id = f"base:{base_slug}"
            if base_id in used_base_ids:
                # Preserve existing unique IDs; disambiguate only collisions.
                base_id = f"base:{slug(item_type)}:{base_slug}"
            suffix = 2
            while base_id in used_base_ids:
                base_id = f"base:{slug(item_type)}:{base_slug}:{suffix}"
                suffix += 1
            used_base_ids.add(base_id)
            bases.append({
                "id": base_id,
                "name": name,
                "slug": base_slug,
                "type": item_type,
                "category": base.get("category") or item_type,
                "slot": slot_for_type(item_type),
                "level": base.get("level"),
                "lines": clean_lines(base.get("lines", [])),
                "imageReference": index.get(("base", name)) or index.get(("base-slug", base_slug)),
                "source": "TorchOfBuilding/data/json/gear_types.json",
                "dataStatus": "community-reference",
            })
    # Legendary records do not consistently include equipmentType. Recover it
    # only from an exact base/name/lines/image match; never guess a slot.
    by_name = {}
    for base in bases:
        by_name.setdefault(base["name"], []).append(base)
    by_lines = {}
    for base in bases:
        if base["lines"]:
            by_lines.setdefault(tuple(base["lines"]), []).append(base)
    legendary_items = []
    for name, record in legendaries.items():
        # The first records in this source are slate cards without gear lines.
        if not record.get("lines") and not record.get("variants"):
            continue
        implicit = clean_lines(record.get("implicit", []))
        image_reference = index.get(("gear", name)) or index.get(("gear-slug", record.get("slug")))
        candidates = by_name.get(name, []) if name in by_name else by_lines.get(tuple(implicit), [])
        image_type = type_from_image_reference(image_reference)
        if image_type and candidates:
            narrowed = [base for base in candidates if base["type"] == image_type]
            if narrowed:
                candidates = narrowed
        if image_reference and candidates:
            exact_image = [base for base in candidates if base.get("imageReference") == image_reference]
            if exact_image:
                candidates = exact_image
        # A shared implicit/image signature is not enough to identify a base.
        base = candidates[0] if len(candidates) == 1 else None
        item_type = (record.get("equipmentType") or record.get("type") or
                     (base or {}).get("type") or image_type or "Equipamiento")
        legendary_items.append({
            "id": f"legendary:{record.get('slug') or slug(name)}",
            "name": name,
            "slug": record.get("slug") or slug(name),
            "baseName": record.get("baseItem") or (base or {}).get("name") or "",
            "baseId": (base or {}).get("id"),
            "baseLevel": (base or {}).get("level"),
            "type": item_type,
            "slot": (base or {}).get("slot") or slot_for_type(item_type),
            "rarity": "legendary",
            "implicit": implicit,
            "variants": record.get("variants") or {},
            "affixes": record.get("lines") or [],
            "imageReference": image_reference,
            "source": "TorchOfBuilding/data/json/legendaries.json",
            "dataStatus": "community-reference",
        })
    return {"bases": sorted(bases, key=lambda x: (x["type"], x["level"] or 0, x["name"])),
            "legendaries": sorted(legendary_items, key=lambda x: x["name"].lower())}


def build_pactspirits(records: dict, images: dict) -> list[dict]:
    index = image_index(images)
    result = []
    for name, record in records.items():
        levels = []
        for level, lines in (record.get("levels") or {}).items():
            levels.append({"level": int(level) if str(level).isdigit() else level, "lines": clean_lines(lines)})
        result.append({
            "id": f"pact:{record.get('slug') or slug(name)}",
            "name": name,
            "slug": record.get("slug") or slug(name),
            "tags": record.get("tags") or [],
            "levels": levels,
            "nodes": record.get("nodes") or [],
            "imageReference": index.get(("pact", name)),
            "source": "TorchOfBuilding/data/json/pactspirits.json",
            "dataStatus": "community-reference",
        })
    return sorted(result, key=lambda x: x["name"].lower())


def build_slates(record: dict, images: dict) -> list[dict]:
    index = image_index(images)
    result = []
    # Pool entries are names + effects, not a verified board layout. Keep them
    # as a catalog only; the UI never draws an invented slate board.
    for pool_name, entries in (record.get("pools") or {}).items():
        for entry in entries:
            name = entry.get("name") or "Divinity Slate"
            result.append({
                "id": f"slate:{slug(pool_name)}:{slug(name)}",
                "name": name,
                "pool": pool_name,
                "kind": entry.get("kind") or "unknown",
                "effect": entry.get("text") or "",
                "imageReference": index.get(("slate", name)),
                "source": "TorchOfBuilding/data/json/slates.json",
                "dataStatus": "effect-catalog-layout-unavailable",
            })
    return result


def build_heroes(existing: dict, vendor_traits: list[dict], images: dict) -> list[dict]:
    index = image_index(images)
    by_hero = {}
    by_trait = {}
    for record in vendor_traits:
        hero = (record.get("hero") or "").replace("|", " ")
        by_hero.setdefault(hero, []).append(record)
        by_trait[slug(record.get("slug") or record.get("name") or "")] = record
    result = []
    for hero in existing.get("heroes", []):
        name = hero.get("nombre") or "Hero"
        short = name.split()[-1]
        vendor_name = f"{name.split()[0]}|{short}"
        # Some source names use the full title before the pipe.
        candidates = by_hero.get(vendor_name) or by_hero.get(name) or []
        traits = []
        for trait in hero.get("traits", []):
            trait_name = trait.get("nombre") or "Trait"
            vendor_record = next((r for r in candidates if slug(r.get("slug") or "") == slug(trait_name) or r.get("name") == trait_name), None)
            # Trait names are stable across the source's hero-name variants
            # (for example Bing/Pin); use the trait as a fallback key.
            vendor_record = vendor_record or by_trait.get(slug(trait_name))
            nodes = []
            if vendor_record:
                for node in vendor_record.get("nodes", []):
                    nodes.append({
                        "id": f"trait:{trait.get('id')}:{node.get('id')}",
                        "name": node.get("name") or trait_name,
                        "requiredLevel": node.get("required_level"),
                        "levels": [level_view(level) for level in node.get("levels", [])],
                    })
            traits.append({
                "id": trait.get("id") or slug(trait_name),
                "name": trait_name,
                "mechanics": trait.get("mecanica") or "",
                "nodes": nodes,
                "imageReference": index.get(("hero", trait.get("id") or slug(trait_name))),
                "source": "data/heroes.json + TorchOfBuilding/data/json/hero_traits.json",
                "dataStatus": "community-ss14",
            })
        result.append({
            "id": slug(short),
            "name": name,
            "shortName": short,
            "traits": traits,
            "imageReference": index.get(("hero", slug(short))),
            "source": "data/heroes.json",
            "dataStatus": "community-ss14",
        })
    return result


def build_fates(records: list[dict]) -> dict:
    """Keep fate/Kismet cards as data, not as a simulated crafting engine."""
    kismets = []
    micro_fates = []
    for record in records:
        if not isinstance(record, dict):
            continue
        kind = record.get("kind") or "unknown"
        item = {
            "id": f"{slug(kind)}:{slug(record.get('name') or 'fate')}",
            "name": record.get("name") or "Fate",
            "kind": kind,
            "slot": record.get("slot") or "unknown",
            "rarity": record.get("rarity") or "unknown",
            "lines": clean_lines(record.get("lines", [])),
            "source": "TorchOfBuilding/data/json/fates.json",
            "dataStatus": "community-reference",
        }
        if kind.lower() == "kismet":
            kismets.append(item)
        else:
            micro_fates.append(item)
    return {"kismets": kismets, "microFates": micro_fates}


def build_hero_memories(record: dict) -> list[dict]:
    result = []
    for name, entry in (record.get("hero_memories") or {}).items():
        if not isinstance(entry, dict):
            continue
        result.append({
            "id": f"memory:{slug(name)}",
            "name": name,
            "baseStats": clean_lines([line.get("text") for line in entry.get("Base Stats", []) if isinstance(line, dict)]),
            "fixedAffixes": clean_lines([line.get("text") for line in entry.get("Fixed Affix", []) if isinstance(line, dict)]),
            "source": "TorchOfBuilding/data/json/crafting.json#hero_memories",
            "dataStatus": "catalog-reference-not-selected-affixes",
        })
    return result


def build_affix_tiers(record: dict) -> dict:
    """Publish tier text for manual selection; weights are not used to roll."""
    result = {}
    for item_type, entry in (record or {}).items():
        if not isinstance(entry, dict):
            continue
        rows = []
        for group in ("prefixes", "suffixes"):
            for affix in entry.get(group) or []:
                if not isinstance(affix, dict) or not affix.get("text"):
                    continue
                rows.append({
                    "family": affix.get("family"), "tier": affix.get("tier"),
                    "text": affix.get("text"), "level": affix.get("level"),
                    "library": affix.get("library"), "crafted": affix.get("crafted"),
                    "group": group,
                })
        if rows:
            result[item_type] = rows
    return result


def build_crafting_reference(record: dict) -> dict:
    """Retain source pools as references, never as a user's crafting history."""
    result = {}
    for key, value in (record or {}).items():
        if key == "hero_memories":
            continue
        if isinstance(value, list):
            rows = []
            for entry in value:
                if isinstance(entry, str):
                    rows.append({"text": entry})
                elif isinstance(entry, dict):
                    rows.append({key: entry.get(key) for key in ("text", "sequence", "gear") if entry.get(key) is not None})
            result[key] = rows
        elif isinstance(value, dict):
            result[key] = {name: clean_lines([line.get("text") for line in lines if isinstance(line, dict)])
                           for name, lines in value.items() if isinstance(lines, list)}
    return result


def build_followers(existing: dict) -> list[dict]:
    result = []
    for record in existing.get("especies", []):
        if not isinstance(record, dict):
            continue
        name = record.get("nombre") or "Follower"
        result.append({
            "id": f"follower:{slug(name)}", "name": name,
            "style": record.get("estilo") or "", "skills": record.get("skills_ej") or [],
            "source": "data/followers.json", "dataStatus": "community-reference",
        })
    return result


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--vendor-dir", type=Path, required=True, help="Extracted TorchOfBuilding repository")
    parser.add_argument("--output", type=Path, default=ROOT / "data" / "lab_catalog.json")
    args = parser.parse_args()
    source = args.vendor_dir / "data" / "json"
    existing_heroes = load(ROOT / "data" / "heroes.json")
    iconos = load(ROOT / "data" / "iconos.json")
    skills = load(source / "skills.json")
    boards = load(source / "talent_boards.json")
    gear_types = load(source / "gear_types.json")
    legendaries = load(source / "legendaries.json")
    pactspirits = load(source / "pactspirits.json")
    slates = load(source / "slates.json")
    hero_traits = load(source / "hero_traits.json")
    images = load(source / "images.json")
    support_rules = load(source / "support_rules.json")
    fates = load(source / "fates.json")
    affix_tiers = load(source / "affix_tiers.json")
    crafting = load(source / "crafting.json")
    followers = load(ROOT / "data" / "followers.json")
    skill_names_by_id = {record.get("id"): name for name, record in skills.items() if record.get("id") is not None}
    # Support-rule IDs belong to a different derived data snapshot. Resolve
    # them only when the ID is present in this catalog; never turn an unknown
    # ID into a support name or a false incompatibility.
    support_rule_names = {}
    unresolved_support_rules = 0
    for active_name, support_ids in (support_rules.get("skills") or {}).items():
        resolved = [skill_names_by_id[skill_id] for skill_id in support_ids if skill_id in skill_names_by_id]
        if len(resolved) == len(support_ids):
            support_rule_names[active_name] = resolved
        else:
            unresolved_support_rules += 1
    fate_catalog = build_fates(fates)

    catalog = {
        "schemaVersion": 1,
        "season": "SS14 Tartarus",
        "dataVersion": "2026-12-29-community-snapshot",
        "source": {
            "name": "TorchOfBuilding community dataset",
            "repository": "https://github.com/tlidpscalc/TorchOfBuilding",
            "license": "GPL-3.0",
            "snapshot": "skills.json records marked SS14Season; other catalogs are reference snapshots",
            "artwork": "Image references only. Game artwork is not redistributed by this generator.",
        },
        "heroes": build_heroes(existing_heroes, hero_traits, images),
        "skills": build_skills(skills, iconos),
        "talentTrees": build_talents(boards, images),
        "equipment": build_equipment(gear_types, legendaries, images),
        "pactspirits": build_pactspirits(pactspirits, images),
        "slates": build_slates(slates, images),
        "kismets": fate_catalog["kismets"],
        "microFates": fate_catalog["microFates"],
        "heroMemories": build_hero_memories(crafting),
        "followers": build_followers(followers),
        "affixTiers": build_affix_tiers(affix_tiers),
        "craftingReference": build_crafting_reference(crafting),
        "supportRules": support_rule_names,
        "supportRulesSource": support_rules.get("_source") or "TorchOfBuilding/data/json/support_rules.json",
        "supportRulesStatus": {"resolved": len(support_rule_names), "unresolved": unresolved_support_rules,
                                "note": "Unknown IDs are left pending, never treated as incompatible."},
        # This is an editable UI template, not a claim about a fixed season's
        # slot count. The laboratory lets the user add/remove slots.
        "equipmentSlotTemplate": [
            {"id": "weapon", "label": "Arma", "verified": False},
            {"id": "offhand", "label": "Mano izquierda", "verified": False},
            {"id": "helmet", "label": "Casco", "verified": False},
            {"id": "chest", "label": "Armadura", "verified": False},
            {"id": "gloves", "label": "Guantes", "verified": False},
            {"id": "boots", "label": "Botas", "verified": False},
            {"id": "belt", "label": "Cinturón", "verified": False},
            {"id": "ring1", "label": "Anillo I", "verified": False},
            {"id": "ring2", "label": "Anillo II", "verified": False},
            {"id": "amulet", "label": "Collar", "verified": False},
        ],
    }
    # Correct a UI label without touching any game data.
    for slot in catalog["equipmentSlotTemplate"]:
        if slot["id"] == "chest":
            slot["label"] = "Armadura"
    dump(args.output, catalog)

    # A compact asset manifest is separate from the game-data catalog. It can
    # be extended with local files later without changing build records.
    manifest = {
        "schemaVersion": 1,
        "cdnBase": "https://cdn.tlidb.com/UI/Textures/Common/Icon/",
        "portraits": iconos.get("portraits", {}),
        "skills": iconos.get("skills", {}),
        "localDirectories": [
            "assets/torchlight/heroes", "assets/torchlight/skills",
            "assets/torchlight/supports", "assets/torchlight/talents",
            "assets/torchlight/equipment", "assets/torchlight/pactspirits",
            "assets/torchlight/divinity", "assets/torchlight/crafting",
        ],
        "licenseNote": "Game names and imagery belong to their respective owners. Local reuse requires permission; remote references are not a license grant.",
        "source": "data/iconos.json + curated image references in data/lab_catalog.json",
        "sources": {
            "communityData": "https://github.com/tlidpscalc/TorchOfBuilding/tree/bf8ffc96f1838f2954352715480875718d4e7dcb",
            "localEffectIcons": "https://github.com/aclinia/torchlight-of-building/tree/1da3826ab5539536a83378fd4aea20ffb3559f98",
        },
    }
    local_icons = ROOT / "web" / "assets" / "torchlight" / "talents"
    if local_icons.exists():
        manifest["talents"] = {
            path.stem: {
                "path": f"assets/torchlight/talents/{path.name}",
                "status": "effect-reference-not-node-specific",
                "license": "MIT repository; underlying game artwork rights remain with their owners",
            }
            for path in sorted(local_icons.glob("*.webp"))
        }
    dump(ROOT / "data" / "asset_manifest.json", manifest)
    print(f"[OK] {args.output}: {len(catalog['skills'])} skills, {len(catalog['talentTrees'])} trees, "
          f"{len(catalog['equipment']['bases'])} bases, {len(catalog['equipment']['legendaries'])} legendaries")


if __name__ == "__main__":
    main()
