#!/usr/bin/env python3
"""Verify local asset files and catalog invariants without fetching artwork.

Remote image references are deliberately reported as references, not as verified
or licensed assets. This script never downloads game artwork.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
IMAGE_URL = re.compile(r"\.(?:png|webp|jpe?g|gif|svg)(?:[?#]|$)", re.IGNORECASE)


def load(path: Path):
    with path.open(encoding="utf-8") as handle:
        return json.load(handle)


def is_remote_image(value: str) -> bool:
    return value.startswith(("https://", "http://")) and bool(IMAGE_URL.search(value))


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", type=Path, help="Optional JSON report path")
    args = parser.parse_args()
    manifest = load(ROOT / "data" / "asset_manifest.json")
    catalog = load(ROOT / "data" / "lab_catalog.json")
    errors: list[str] = []
    local_assets = []
    for name, entry in (manifest.get("talents") or {}).items():
        relative = entry.get("path", "") if isinstance(entry, dict) else str(entry)
        file = ROOT / "web" / relative
        if not relative.startswith("assets/") or not file.is_file():
            errors.append(f"Missing or unsafe local asset: {name} -> {relative}")
            continue
        payload = file.read_bytes()
        if len(payload) < 12 or payload[:4] != b"RIFF" or payload[8:12] != b"WEBP":
            errors.append(f"Invalid WebP signature: {relative}")
        local_assets.append({"id": name, "path": relative, "bytes": len(payload), "sha256": hashlib.sha256(payload).hexdigest()})

    groups = {
        "skills": catalog.get("skills", []),
        "talentTrees": catalog.get("talentTrees", []),
        "bases": catalog.get("equipment", {}).get("bases", []),
        "legendaries": catalog.get("equipment", {}).get("legendaries", []),
        "kismets": catalog.get("kismets", []),
    }
    for group_name, records in groups.items():
        ids = [record.get("id") for record in records]
        if any(not value for value in ids):
            errors.append(f"Empty stable ID in {group_name}")
        if len(ids) != len(set(ids)):
            errors.append(f"Duplicate stable IDs in {group_name}")

    for filename in ("lab_catalog.json", "asset_manifest.json"):
        source = ROOT / "data" / filename
        deployed = ROOT / "web" / "assets" / "data" / filename
        if not deployed.is_file():
            errors.append(f"Missing deployment copy: {deployed}")
        elif load(source) != load(deployed):
            errors.append(f"Deployment copy is stale: {filename}")

    # Catalog imageReference values are mostly relative source paths. The
    # manifest's portraits/skills maps contain the actual remote CDN URLs.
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
        "schemaVersion": 1,
        "status": "error" if errors else "ok",
        "localAssets": local_assets,
        "localAssetCount": len(local_assets),
        "relativeImageReferences": len(relative_images),
        "remoteImageReferences": len(remote_images),
        "uniqueRemoteImageReferences": len(set(remote_images)),
        "remoteReferencesVerified": False,
        "remoteReferenceNote": "References are audit metadata only; no download or license verification is performed.",
        "errors": errors,
    }
    text = json.dumps(report, ensure_ascii=False, indent=2)
    if args.output:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(text + "\n", encoding="utf-8")
    print(text)
    if errors:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
