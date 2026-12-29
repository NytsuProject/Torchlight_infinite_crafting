#!/usr/bin/env python3
"""Audit local artwork, catalog identity and talent coordinates.

This script is intentionally offline. Remote image URLs in the older catalog
are audit metadata only; they are never downloaded or treated as licensed
assets. The TLI-Dummy-Lab manifest, when present, is checked against the actual
files deployed below ``web/``.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import unicodedata
from pathlib import Path, PurePosixPath

ROOT = Path(__file__).resolve().parents[1]
IMAGE_URL = re.compile(r"\.(?:png|webp|jpe?g|gif|svg)(?:[?#]|$)", re.IGNORECASE)


def load(path: Path):
    with path.open(encoding="utf-8") as handle:
        return json.load(handle)


def normalize(value) -> str:
    text = unicodedata.normalize("NFD", str(value or "")).encode("ascii", "ignore").decode()
    text = text.lower().replace("'", "").replace("’", "")
    return re.sub(r"^_+|_+$", "", re.sub(r"[^a-z0-9]+", "_", text))


def effect_key(value) -> str:
    """Match the importer's effect normalization without importing Node."""
    text = re.sub(r"\(max active divinity:\s*\d+\)", "", str(value or ""), flags=re.IGNORECASE)
    text = normalize(text)
    text = re.sub(r"_point_s(?=_|$)", "_point", text)
    text = re.sub(r"_points(?=_|$)", "_point", text)
    text = re.sub(r"_stack_s(?=_|$)", "_stack", text)
    return re.sub(r"_(\d+(?:\.\d+)?)_s(?=_|$)", lambda match: f"_{match.group(1)}s", text)


def is_remote_image(value: str) -> bool:
    return value.startswith(("https://", "http://")) and bool(IMAGE_URL.search(value))


def safe_relative(value: str) -> bool:
    if not isinstance(value, str) or not value.startswith("assets/") or "\\" in value:
        return False
    path = PurePosixPath(value)
    return not path.is_absolute() and ".." not in path.parts and "." not in path.parts


def valid_image(path: Path) -> bool:
    payload = path.read_bytes()
    suffix = path.suffix.lower()
    if suffix == ".webp":
        return len(payload) >= 12 and payload[:4] == b"RIFF" and payload[8:12] == b"WEBP"
    if suffix == ".png":
        return payload.startswith(b"\x89PNG\r\n\x1a\n")
    if suffix in {".jpg", ".jpeg"}:
        return payload.startswith(b"\xff\xd8\xff")
    if suffix == ".gif":
        return payload.startswith((b"GIF87a", b"GIF89a"))
    if suffix == ".svg":
        return b"<svg" in payload[:8192] or b"<?xml" in payload[:1024]
    return False


def coordinate(value) -> tuple[int, int] | None:
    if isinstance(value, (list, tuple)) and len(value) == 2:
        try:
            return int(value[0]), int(value[1])
        except (TypeError, ValueError):
            return None
    if isinstance(value, str):
        parts = value.split(":")
        if len(parts) >= 2:
            try:
                return int(parts[-2]), int(parts[-1])
            except ValueError:
                return None
    return None


def edge_key(edge) -> tuple:
    if isinstance(edge, dict):
        left, right = coordinate(edge.get("from")), coordinate(edge.get("to"))
    elif isinstance(edge, (list, tuple)) and len(edge) == 4:
        left, right = (int(edge[0]), int(edge[1])), (int(edge[2]), int(edge[3]))
    else:
        return None
    if left is None or right is None:
        return None
    return tuple(sorted((left, right)))


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", type=Path, help="Optional JSON report path")
    parser.add_argument("--json", action="store_true", help="Print the complete JSON report")
    args = parser.parse_args()

    manifest = load(ROOT / "data" / "asset_manifest.json")
    catalog = load(ROOT / "data" / "lab_catalog.json")
    reference_path = ROOT / "data" / "reference_assets.json"
    reference = load(reference_path) if reference_path.is_file() else None
    errors: list[str] = []
    warnings: list[str] = []
    local_assets: dict[str, dict] = {}
    reference_files = set((reference or {}).get("files") or [])

    def register(relative, origin: str, require_listed: bool = False) -> None:
        if not isinstance(relative, str) or not relative:
            return
        relative = relative[2:] if relative.startswith("./") else relative
        if not safe_relative(relative):
            if relative.startswith(("http://", "https://")):
                return
            errors.append(f"Unsafe or non-local asset in {origin}: {relative}")
            return
        file = ROOT / "web" / relative
        if not file.is_file():
            errors.append(f"Missing local asset in {origin}: {relative}")
            return
        if require_listed and reference is not None and relative not in reference_files:
            errors.append(f"Asset not listed in reference manifest ({origin}): {relative}")
        if relative not in local_assets:
            payload = file.read_bytes()
            if not valid_image(file):
                errors.append(f"Invalid image signature: {relative}")
            local_assets[relative] = {
                "path": relative,
                "bytes": len(payload),
                "sha256": hashlib.sha256(payload).hexdigest(),
            }

    # Validate the complete copied inventory first, then every resolver map.
    if reference is not None:
        for relative in reference_files:
            register(relative, "reference.files")
        for group_name in (
            "skills", "heroes", "heroPortraits", "traits", "traitIcons", "gear",
            "pactspirits", "kismets", "followers", "heroMemories", "coreTalents",
        ):
            group = reference.get(group_name) or {}
            if isinstance(group, dict):
                for key, value in group.items():
                    if isinstance(value, str):
                        register(value, f"reference.{group_name}.{key}", require_listed=True)
        for tree_name, tree in (reference.get("trees") or {}).items():
            for value in [tree.get("emblem"), *(tree.get("nodes") or {}).values(), *(tree.get("core") or {}).values()]:
                register(value, f"reference.trees.{tree_name}", require_listed=True)
            for record in [*list(tree.get("nodeRecords") or []), *list(tree.get("coreRecords") or [])]:
                register(record.get("icon"), f"reference.trees.{tree_name}.records", require_listed=True)
        for record in reference.get("slateRecords") or []:
            register(record.get("path"), f"reference.slateRecords.{record.get('id')}", require_listed=True)

    # Preserve the original manifest audit as well as the new reference audit.
    for name, entry in (manifest.get("talents") or {}).items():
        relative = entry.get("path", "") if isinstance(entry, dict) else str(entry)
        register(relative, f"asset_manifest.talents.{name}")

    # Stable IDs for the curated groups. Slate IDs are intentionally audited
    # separately: the source repeats names for different effects.
    groups = {
        "skills": catalog.get("skills", []),
        "heroes": catalog.get("heroes", []),
        "traits": [trait for hero in catalog.get("heroes", []) for trait in hero.get("traits", [])],
        "talentTrees": catalog.get("talentTrees", []),
        "bases": catalog.get("equipment", {}).get("bases", []),
        "legendaries": catalog.get("equipment", {}).get("legendaries", []),
        "pactspirits": catalog.get("pactspirits", []),
        "kismets": catalog.get("kismets", []),
        "heroMemories": catalog.get("heroMemories", []),
        "followers": catalog.get("followers", []),
    }
    for group_name, records in groups.items():
        ids = [record.get("id") for record in records]
        if any(not value for value in ids):
            errors.append(f"Empty stable ID in {group_name}")
        if len(ids) != len(set(ids)):
            errors.append(f"Duplicate stable IDs in {group_name}")

    slates = catalog.get("slates", [])
    slate_ids = [record.get("id") for record in slates]
    duplicate_slate_ids = len(slate_ids) - len(set(slate_ids))
    if duplicate_slate_ids:
        warnings.append(f"{duplicate_slate_ids} repeated slate IDs retained from the source; pool/kind/effect disambiguates them")
    slate_keys = [(record.get("id"), record.get("pool"), record.get("kind"), record.get("effect")) for record in slates]
    if len(slate_keys) != len(set(slate_keys)):
        errors.append("Duplicate slate records with identical id/pool/kind/effect")

    # Coordinates, cores and links must agree structurally with the reference.
    coordinate_checks = 0
    link_checks = 0
    if reference is not None:
        for tree in catalog.get("talentTrees", []):
            tree_id = tree.get("id")
            nodes = tree.get("nodes") or []
            node_ids = [node.get("id") for node in nodes]
            if len(node_ids) != len(set(node_ids)):
                errors.append(f"Duplicate node IDs in {tree_id}")
            current_coordinates = [coordinate((node.get("col"), node.get("row"))) for node in nodes]
            if any(value is None for value in current_coordinates) or len(current_coordinates) != len(set(current_coordinates)):
                errors.append(f"Missing or duplicate talent coordinates in {tree_id}")
            known_ids = set(node_ids)
            for link in tree.get("links") or []:
                if link.get("from") not in known_ids or link.get("to") not in known_ids:
                    errors.append(f"Link endpoint missing in {tree_id}: {link}")
                link_checks += 1
            reference_tree = (reference.get("trees") or {}).get(normalize(tree.get("name")))
            if not reference_tree:
                errors.append(f"Reference tree missing: {tree.get('name')}")
                continue
            reference_coordinates = {coordinate(record.get("coordinate")) for record in reference_tree.get("nodeRecords") or []}
            reference_coordinates.discard(None)
            if set(current_coordinates) != reference_coordinates:
                errors.append(f"Talent coordinate mismatch: {tree.get('name')}")
            coordinate_checks += len(current_coordinates)
            current_cores = {normalize(core.get("name")) for core in tree.get("coreTalents") or []}
            reference_cores = {normalize(core.get("name")) for core in reference_tree.get("coreRecords") or []}
            if current_cores != reference_cores:
                errors.append(f"Core talent mismatch: {tree.get('name')}")
            current_edges = {edge_key(link) for link in tree.get("links") or []}
            reference_edges = {edge_key(edge) for edge in reference_tree.get("edges") or []}
            current_edges.discard(None)
            reference_edges.discard(None)
            if current_edges != reference_edges:
                errors.append(f"Talent link mismatch: {tree.get('name')}")

    # Deployment copies must be byte-for-byte equivalent as JSON values.
    for filename in ("lab_catalog.json", "asset_manifest.json", "reference_assets.json"):
        source = ROOT / "data" / filename
        if not source.is_file():
            if filename == "reference_assets.json":
                continue
            errors.append(f"Missing source data: {filename}")
            continue
        deployed = ROOT / "web" / "assets" / "data" / filename
        if not deployed.is_file():
            errors.append(f"Missing deployment copy: {deployed}")
        elif load(source) != load(deployed):
            errors.append(f"Deployment copy is stale: {filename}")

    # Coverage is checked against the actual catalog, not just copied numbers.
    coverage = {}
    slate_identity_checks = 0
    if reference is not None:
        for key, records in (("skillCoverage", catalog.get("skills", [])), ("heroCoverage", [trait for hero in catalog.get("heroes", []) for trait in hero.get("traits", [])]), ("heroMemoryCoverage", catalog.get("heroMemories", []))):
            value = reference.get(key) or {}
            coverage[key] = value
            if value.get("total") != len(records) or value.get("resolved") != len(records) or value.get("missing"):
                errors.append(f"Incomplete {key}: {value}")
        slate_coverage = reference.get("slateCoverage") or {}
        coverage["slateCoverage"] = slate_coverage
        if slate_coverage.get("total") != len(slates):
            errors.append("Slate coverage total does not match catalog")
        if slate_coverage.get("resolved", 0) + slate_coverage.get("missing", 0) != len(slates):
            errors.append("Slate coverage resolved/missing counts are inconsistent")
        if slate_coverage.get("exact", 0) + slate_coverage.get("fallback", 0) + slate_coverage.get("missing", 0) != len(slates):
            errors.append("Slate coverage exact/fallback/missing counts are inconsistent")
        if slate_coverage.get("resolved", 0) != slate_coverage.get("exact", 0) + slate_coverage.get("fallback", 0):
            errors.append("Slate coverage resolved must equal exact plus fallback")
        if slate_coverage.get("missingRecords"):
            warnings.append(f"{len(slate_coverage['missingRecords'])} slates have no verified local icon and use the initial fallback")
        if slate_coverage.get("ambiguous"):
            warnings.append(f"{slate_coverage['ambiguous']} slates have ambiguous node art; an explicit pool fallback is used")
        slate_records = reference.get("slateRecords") or []
        if len(slate_records) != len(slates):
            errors.append("Slate record index does not contain one entry per catalog record")
        for index, (record, entry) in enumerate(zip(slates, slate_records)):
            slate_identity_checks += 1
            if not isinstance(entry, dict):
                errors.append(f"Slate record {index} is not an object")
                continue
            mismatches = []
            for field in ("id", "pool", "name", "kind"):
                if entry.get(field) != record.get(field):
                    mismatches.append(field)
            if entry.get("effectKey") != effect_key(record.get("effect")):
                mismatches.append("effectKey")
            if mismatches and len(errors) < 20:
                errors.append(f"Slate record {index} does not match catalog fields: {', '.join(mismatches)}")
            elif mismatches:
                errors.append(f"Slate record {index} has additional identity mismatches")

    # Keep remote references visible as audit metadata, never as loaded assets.
    image_fields: list[str] = []
    remote_images: list[str] = []

    def collect_catalog(value):
        if isinstance(value, dict):
            for key, child in value.items():
                if key in {"imageReference", "icon", "src", "reference"} and isinstance(child, str):
                    image_fields.append(child)
                    if is_remote_image(child):
                        remote_images.append(child)
                else:
                    collect_catalog(child)
        elif isinstance(value, list):
            for child in value:
                collect_catalog(child)

    collect_catalog(catalog)
    for group_name in ("portraits", "skills"):
        for value in (manifest.get(group_name) or {}).values():
            if isinstance(value, str) and is_remote_image(value):
                remote_images.append(value)
    relative_images = [value for value in image_fields if not value.startswith(("https://", "http://"))]

    report = {
        "schemaVersion": 2,
        "status": "error" if errors else "ok",
        "localAssets": sorted(local_assets.values(), key=lambda item: item["path"]),
        "localAssetCount": len(local_assets),
        "referenceFileCount": len(reference_files),
        "coverage": coverage,
        "coordinateChecks": coordinate_checks,
        "linkChecks": link_checks,
        "slateIdentityChecks": slate_identity_checks,
        "relativeImageReferences": len(relative_images),
        "remoteImageReferences": len(remote_images),
        "uniqueRemoteImageReferences": len(set(remote_images)),
        "remoteReferencesVerified": False,
        "remoteReferenceNote": "References are audit metadata only; no download or license verification is performed.",
        "warnings": warnings,
        "errors": errors,
    }
    text = json.dumps(report, ensure_ascii=False, indent=2)
    if args.output:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(text + "\n", encoding="utf-8")
    if args.json:
        print(text)
    else:
        print(json.dumps({key: report[key] for key in (
            "status", "localAssetCount", "referenceFileCount", "coverage",
            "coordinateChecks", "linkChecks", "slateIdentityChecks", "relativeImageReferences",
            "remoteImageReferences", "uniqueRemoteImageReferences", "warnings", "errors",
        )}, ensure_ascii=False, indent=2))
    if errors:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
