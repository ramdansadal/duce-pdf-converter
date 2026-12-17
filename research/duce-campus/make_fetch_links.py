#!/usr/bin/env python3
"""Generate a small, exact external-fetch link sheet from saved inventories."""
from __future__ import annotations

import json
from pathlib import Path
from urllib.parse import quote

ROOT = Path(__file__).resolve().parent
LOAD = lambda name: json.loads((ROOT / name).read_text(encoding="utf-8"))


def main() -> None:
    inventory = LOAD("building-ids.json")
    boundary = LOAD("campus-boundary.geojson")
    relation = LOAD("building-relation-17303289.geojson")
    heights = LOAD("height-samples.json")
    priority_queries = LOAD("height-sample-queries.json")
    geometry_queries = LOAD("geometry-queries.json")
    priority_meta = LOAD("source-overpass/priority-ways.meta.json")
    register = LOAD("source-register.json")
    microsoft = next(s for s in register["sources"] if s["id"] == "microsoft-global-ml")

    way_query = "[out:json][timeout:60];(" + ";".join(f"way({i})" for i in inventory["way_ids"]) + ";);out tags geom;"
    all_ways_url = "https://ovp.dresel.systems/api-af/interpreter?data=" + quote(way_query, safe="")
    campus_base = "[out:json][timeout:60];way(952873318);map_to_area->.searchArea;(way(952873318);way[\"building\"](area.searchArea););"
    campus_query = campus_base + "out tags geom;"
    campus_url = "https://ovp.dresel.systems/api-af/interpreter?data=" + quote(campus_query, safe="")
    campus_ids_url = "https://ovp.dresel.systems/api-af/interpreter?data=" + quote(campus_base + "out ids;", safe="")
    campus_count_url = "https://ovp.dresel.systems/api-af/interpreter?data=" + quote(campus_base + "out count;", safe="")
    cog = heights["metadata"]["source_cog"]
    cog_info_url = "https://titiler.xyz/cog/info?url=" + quote(cog, safe="")

    links = {
        "prepared_date": "2026-12-17",
        "instruction": "Fetch only the listed small JSON responses unless you explicitly want the optional 49.1 MB Microsoft partition. Do not download the full Google COG.",
        "overpass": {
            "boundary_way_952873318": boundary["metadata"]["source_url"],
            "campus_boundary_and_96_ways_one_json": campus_url,
            "campus_boundary_and_96_ways_query": campus_query,
            "campus_boundary_and_96_ways_ids": campus_ids_url,
            "campus_boundary_and_96_ways_count": campus_count_url,
            "all_96_ways_explicit_id_fallback": all_ways_url,
            "all_96_ways_query": way_query,
            "relation_17303289": relation["metadata"]["source_url"],
            "priority_15_ways": priority_meta["source_url"],
            "eight_derived_geometry_batches": [q["url"] for q in geometry_queries],
        },
        "google": {
            "cog_info_titiler": cog_info_url,
            "cog_object_metadata_gcs": heights["metadata"]["source_cog_metadata_url"],
            "temporal_manifest": "https://storage.googleapis.com/open-buildings-temporal-data/v1/manifests/19_EPSG_32737_2023_06_30.json",
            "priority_point_queries": [q["url"] for q in priority_queries],
            "all_97_point_queries_file": "height-samples.json",
            "full_cog_url_not_for_download": cog,
            "full_cog_size_bytes": heights["metadata"]["source_cog_size_bytes"],
        },
        "microsoft_optional": {
            "release": microsoft["release"],
            "quadkey": microsoft["manifest_row"]["QuadKey"],
            "partition_url": microsoft["manifest_row"]["Url"],
            "partition_size": microsoft["manifest_row"]["Size"],
            "manifest_url": microsoft["manifest_url"],
            "caveat": "This is the smallest official partition identified as containing the campus, not a campus-only extract. No smaller official campus-only download endpoint was verified. Skip it if you want only tiny responses.",
        },
    }
    (ROOT / "fetch-links.json").write_text(json.dumps(links, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    def link(label: str, url: str) -> str:
        return f"- [{label}]({url})"

    lines = [
        "# Exact fetch links — small responses first",
        "",
        "Prepared 2026-12-17. Save Overpass/TiTiler responses as `.json`. These links return campus-sized JSON or metadata; **do not download the full Google COG**.",
        "",
        "## 1. OSM geometry (small JSON)",
        "",
        link("Campus boundary + all 96 building ways — one short Overpass JSON URL", campus_url),
        link("Tiny ID inventory check (97 ways = boundary + 96 buildings)", campus_ids_url),
        link("Tiny count check (97 ways)", campus_count_url),
        link("Campus boundary only — way 952873318", links["overpass"]["boundary_way_952873318"]),
        link("School relation 17303289 with member geometry", links["overpass"]["relation_17303289"]),
        link("Priority 15 ways (named, level-tagged, crossing)", links["overpass"]["priority_15_ways"]),
        "",
        "The short campus-area URL was tested successfully: its count response is 97 ways (the boundary plus 96 building ways), and its ID response matches the saved inventory. It returns one HTTP JSON response; the Arena page reader may split its display into chunks. The explicit 96-ID fallback and eight older derived-geometry batch URLs are preserved in `fetch-links.json` and `geometry-queries.json` if needed.",
        "",
        "## 2. Google metadata and tiny point responses",
        "",
        link("TiTiler COG info (band names, CRS, bounds, dimensions)", cog_info_url),
        link("Google Cloud Storage object metadata (generation and byte size)", links["google"]["cog_object_metadata_gcs"]),
        link("Google temporal manifest for the containing S2 cell", links["google"]["temporal_manifest"]),
        "",
        "The following point links return only a few JSON values. They reference the remote COG but do **not** download it. All 97 point URLs are in `height-samples.json`; the 16 priority URLs are also in `fetch-links.json`.",
        "",
        "| Feature | Tiny TiTiler point JSON |",
        "|---|---|",
    ]
    for q in priority_queries:
        label = f"{q['osm_type']}/{q['osm_id']}" + (f" — {q['name']}" if q.get("name") else "")
        lines.append(f"| {label} | [open JSON]({q['url']}) |")
    lines += [
        "",
        "## 3. Optional Microsoft partition — 49.1 MB, not campus-only",
        "",
        link("Microsoft Tanzania quadkey 300112113 gzip GeoJSONL (49.1 MB)", links["microsoft_optional"]["partition_url"]),
        "",
        "This is the smallest official partition identified as containing the campus. It is **not** a campus-only extract, and no smaller official campus-only download endpoint was verified. Skip it if you want only tiny responses; the existing OSM/Google deliverables do not require it. Do not download Microsoft's global dataset or coverage GeoJSON.",
        "",
        "## Do not fetch for this task",
        "",
        f"- The full Google COG ({links['google']['full_cog_size_bytes']:,} bytes). Use the metadata and point links above instead.",
        "- Microsoft's global dataset, full manifest, or global coverage GeoJSON.",
        "- A full GBA Africa tile; no small campus-specific GBA endpoint was verified.",
        "",
        "Machine-readable URLs and notes are in `fetch-links.json`.",
        "",
    ]
    (ROOT / "FETCH-LINKS.md").write_text("\n".join(lines), encoding="utf-8")
    print(f"Wrote FETCH-LINKS.md and fetch-links.json; short campus URL length {len(campus_url)}")


if __name__ == "__main__":
    main()
