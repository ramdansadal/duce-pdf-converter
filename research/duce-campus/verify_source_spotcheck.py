#!/usr/bin/env python3
"""Compare saved normalized Overpass spot-check responses with derived GeoJSON.

The normalized responses were transcribed from fresh fetch_page results; this
script checks the derived files against those saved responses. It does not
prove real-world positional accuracy or verify the other 81 way geometries.
"""
from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SOURCE = ROOT / "source-overpass"


def load(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))


def main() -> None:
    errors: list[str] = []
    priority = load(SOURCE / "priority-ways.json")
    derived = {}
    for path in sorted((ROOT / "batches").glob("batch-*.geojson")):
        for feature in load(path)["features"]:
            derived[int(feature["properties"]["osm_id"])] = feature

    priority_ids = []
    for element in priority["elements"]:
        osm_id = int(element["tags"]["osm_id"])
        priority_ids.append(osm_id)
        feature = derived.get(osm_id)
        if feature is None:
            errors.append(f"way/{osm_id}: missing derived feature")
            continue
        if element["geometry"] != feature["geometry"]:
            errors.append(f"way/{osm_id}: geometry differs")
        source_tags = {k: v for k, v in element["tags"].items() if k not in ("_osm_type", "osm_id")}
        derived_tags = {k: v for k, v in feature["properties"].items() if k != "osm_id"}
        if source_tags != derived_tags:
            errors.append(f"way/{osm_id}: tags differ")

    boundary_source = load(SOURCE / "campus-boundary-952873318.json")["elements"][0]
    boundary_derived = load(ROOT / "campus-boundary.geojson")["features"][0]
    source_ring = [[p["lon"], p["lat"]] for p in boundary_source["geometry"]]
    if source_ring != boundary_derived["geometry"]["coordinates"][0]:
        errors.append("way/952873318: boundary ring differs")
    source_tags = dict(boundary_source["tags"])
    derived_tags = {k: v for k, v in boundary_derived["properties"].items() if k not in ("osm_type", "osm_id")}
    if source_tags != derived_tags:
        errors.append("way/952873318: boundary tags differ")

    relation_source = load(SOURCE / "relation-17303289.json")["elements"][0]
    relation_derived = load(ROOT / "building-relation-17303289.geojson")["features"][0]
    source_members = {m["role"]: m for m in relation_source["members"]}
    derived_rings = relation_derived["geometry"]["coordinates"]
    # The derived file stores outer ring first, inner ring second.
    for role, index in (("outer", 0), ("inner", 1)):
        member = source_members.get(role)
        if member is None:
            errors.append(f"relation/17303289: missing {role} member")
            continue
        ring = [[p["lon"], p["lat"]] for p in member["geometry"]]
        if ring != derived_rings[index]:
            errors.append(f"relation/17303289: {role} ring differs")
    source_member_refs = sorted((m["type"], m["ref"], m["role"]) for m in relation_source["members"])
    derived_member_refs = sorted((m["type"], m["ref"], m["role"]) for m in relation_derived["properties"]["members"])
    if source_member_refs != derived_member_refs:
        errors.append("relation/17303289: member refs/roles differ")
    source_tags = dict(relation_source["tags"])
    derived_tags = {k: v for k, v in relation_derived["properties"].items() if k not in ("osm_type", "osm_id", "members")}
    if source_tags != derived_tags:
        errors.append("relation/17303289: tags differ")

    result = {
        "status": "passed" if not errors else "failed",
        "errors": errors,
        "priority_way_count": len(priority_ids),
        "priority_way_ids": sorted(priority_ids),
        "priority_coverage": {
            "named_building_ids": [365657097, 365657135, 369466908, 1039591751],
            "level_tagged_ids": [365657096, 365657097, 365657121, 365657103, 365657116, 365657129, 365657184, 369465865, 369465866, 365657135, 365657175],
            "boundary_crossing_ids": [369467541, 1253923633],
        },
        "boundary_way_verified": 952873318,
        "relation_verified": 17303289,
        "scope_caveat": "Exact comparison against normalized fresh Overpass responses for 15 priority ways, the boundary, and the relation. The normalized responses themselves were manually transcribed from fetch_page chunks; the other 81 way geometries and real-world positional accuracy remain unverified.",
        "source_metadata": ["source-overpass/priority-ways.meta.json", "source-overpass/boundary-relation.meta.json"],
    }
    (ROOT / "source-spotcheck-validation.json").write_text(json.dumps(result, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(json.dumps(result, indent=2, ensure_ascii=False))
    if errors:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
