#!/usr/bin/env python3
"""Validate and join saved Google point reads to the DUCE OSM footprints.

This script is deliberately offline: it uses only the saved GeoJSON, query
inventories, and manually recorded TiTiler response patches.  It does not
create measured heights, zonal statistics, or a validated 3D model.

Run from the repository root with:
    PYTHONPATH=/tmp/duce-py python research/duce-campus/join_height_samples.py
"""
from __future__ import annotations

import csv
import json
import math
import statistics
from collections import Counter
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

from shapely.geometry import Point, shape

ROOT = Path(__file__).resolve().parent


def load(name: str):
    return json.loads((ROOT / name).read_text(encoding="utf-8"))


def dump(name: str, value) -> None:
    (ROOT / name).write_text(
        json.dumps(value, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
    )


def key(row) -> tuple[str, int]:
    return row["osm_type"], int(row["osm_id"])


def feature_key(feature) -> tuple[str, int]:
    return key(feature["properties"])


def finite_number(value) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(value)


def main() -> None:
    candidates = load("building-candidates.geojson")
    strict = load("campus-buildings.geojson")
    height_data = load("height-samples.json")
    priority_queries = load("height-sample-queries.json")
    remaining_queries = load("height-remaining-queries.json")
    queries = priority_queries + remaining_queries
    samples = height_data["samples"]
    features = candidates["features"]

    errors: list[str] = []
    checks: dict[str, object] = {}

    def require(condition: bool, message: str) -> None:
        if not condition:
            errors.append(message)

    feature_by_key = {feature_key(f): f for f in features}
    query_by_key = {key(q): q for q in queries}
    sample_by_key = {key(s): s for s in samples}
    require(len(features) == 97, f"expected 97 candidates, got {len(features)}")
    require(len(feature_by_key) == len(features), "duplicate candidate OSM keys")
    require(len(queries) == 97, f"expected 97 queries, got {len(queries)}")
    require(len(query_by_key) == len(queries), "duplicate query OSM keys")
    require(len(samples) == 97, f"expected 97 samples, got {len(samples)}")
    require(len(sample_by_key) == len(samples), "duplicate sample OSM keys")
    require(set(feature_by_key) == set(query_by_key), "candidate/query ID sets differ")
    require(set(feature_by_key) == set(sample_by_key), "candidate/sample ID sets differ")
    require(height_data["metadata"].get("read_count") == 97, "metadata read_count is not 97")
    require(height_data["metadata"].get("pending_count") == 0, "metadata pending_count is not zero")

    strict_keys = {feature_key(f) for f in strict["features"]}
    contained_keys = {feature_key(f) for f in features if f["properties"]["campus_containment"] == "contained"}
    require(len(strict["features"]) == 95, "strict output does not contain 95 features")
    require(strict_keys == contained_keys, "strict output IDs differ from contained candidate IDs")

    # Check every manually recorded remaining-query patch against the merged row.
    patch_checks = {}
    for query in remaining_queries:
        batch = int(query["batch"])
        patch_name = f"height-patches/batch-{batch:02d}.json"
        if not (ROOT / patch_name).exists():
            errors.append(f"missing {patch_name}")
            continue
        patch = load(patch_name)
        patch_checks.setdefault(batch, set()).add(str(query["osm_id"]))
        sample = sample_by_key.get(key(query))
        if sample is None:
            continue
        values = patch.get(str(query["osm_id"]))
        require(isinstance(values, list) and len(values) == 3, f"bad patch triplet for {query['osm_id']}")
        if isinstance(values, list) and len(values) == 3:
            actual = [
                sample.get("building_fractional_count"),
                sample.get("building_height_m_modelled"),
                sample.get("building_presence_uncalibrated"),
            ]
            require(actual == values, f"patch/merged value mismatch for {query['osm_id']}: {actual} != {values}")
    for batch, ids in sorted(patch_checks.items()):
        patch = load(f"height-patches/batch-{batch:02d}.json")
        require(set(patch) == ids, f"batch {batch} patch IDs differ from query batch IDs")
    checks["remaining_patch_batches_verified"] = sorted(patch_checks)

    source_cog = height_data["metadata"]["source_cog"]
    for sample in samples:
        k = key(sample)
        label = f"{k[0]}/{k[1]}"
        feature = feature_by_key.get(k)
        query = query_by_key.get(k)
        if feature is None or query is None:
            continue
        props = feature["properties"]
        require(sample.get("status") == "read", f"{label} is not read")
        require(sample.get("lon") == query.get("lon") and sample.get("lat") == query.get("lat"), f"{label} sample/query coordinates differ")
        require(sample.get("lon") == props.get("sample_lon") and sample.get("lat") == props.get("sample_lat"), f"{label} sample/footprint coordinates differ")
        require(sample.get("containment") == props.get("campus_containment"), f"{label} containment differs")
        require(sample.get("name") == props.get("name"), f"{label} name differs")
        require(sample.get("building_levels") == props.get("building:levels"), f"{label} levels differ")
        require(sample.get("query_url") == query.get("url"), f"{label} query URL differs")

        parsed = urlsplit(sample["query_url"])
        require(parsed.path.startswith("/cog/point/"), f"{label} is not a point endpoint")
        require(parse_qs(parsed.query).get("bidx") == ["1", "2", "3"], f"{label} band order is not 1,2,3")
        require(parse_qs(parsed.query).get("url") == [source_cog], f"{label} source COG differs")
        coordinate_text = parsed.path.rsplit("/", 1)[-1]
        try:
            query_lon, query_lat = (float(v) for v in coordinate_text.split(","))
            require(abs(query_lon - sample["lon"]) < 1e-9 and abs(query_lat - sample["lat"]) < 1e-9, f"{label} URL coordinates differ")
        except (ValueError, TypeError):
            errors.append(f"{label} URL coordinates are unparseable")

        values = [
            sample.get("building_fractional_count"),
            sample.get("building_height_m_modelled"),
            sample.get("building_presence_uncalibrated"),
        ]
        require(all(finite_number(v) for v in values), f"{label} has non-finite/missing values")
        if all(finite_number(v) for v in values):
            require(0 <= values[0] <= 1, f"{label} fractional count outside [0,1]")
            require(0 <= values[1] <= 100, f"{label} modelled height outside [0,100]")
            require(0 <= values[2] <= 1, f"{label} presence outside [0,1]")

        geometry = shape(feature["geometry"])
        point = Point(sample["lon"], sample["lat"])
        require(geometry.is_valid, f"{label} footprint is invalid")
        require(geometry.covers(point), f"{label} sample point is outside its footprint")
        representative = geometry.representative_point()
        require(round(representative.x, 7) == sample["lon"] and round(representative.y, 7) == sample["lat"], f"{label} is not the saved representative point")

    checks.update({
        "candidate_count": len(features),
        "way_count": sum(f["properties"].get("osm_type") == "way" for f in features),
        "relation_count": sum(f["properties"].get("osm_type") == "relation" for f in features),
        "strict_contained_count": len(strict_keys),
        "sample_count": len(samples),
        "unique_sample_keys": len(sample_by_key),
        "all_sample_points_inside_own_footprint": not any("sample point is outside" in e for e in errors),
        "all_query_urls_have_bidx_1_2_3": not any("band order" in e for e in errors),
        "all_values_finite_and_in_documented_ranges": not any("outside" in e or "non-finite" in e for e in errors),
    })

    if errors:
        dump("height-validation.json", {"status": "failed", "errors": errors, "checks": checks})
        raise SystemExit("Validation failed:\n" + "\n".join(errors))

    height_metadata = {
        "join_status": "modelled_single_pixel_samples_only",
        "source_dataset": height_data["metadata"]["source_dataset"],
        "source_cog": source_cog,
        "source_cog_generation": "1730368677909703",
        "source_cog_size_bytes": 1389320812,
        "retrieved_date": height_data["metadata"]["retrieved_date"],
        "band_mapping": height_data["metadata"]["band_mapping"],
        "sample_method": "One TiTiler /cog/point read at each footprint's Shapely representative_point; explicit bidx=1,2,3",
        "strict_selection": "Only OSM features fully contained by saved OSM way 952873318; crossing ways 369467541 and 1253923633 are excluded, not clipped",
        "warning": "These are modelled single-pixel values, not measured roof heights, zonal building statistics, or campus-specific accuracy validation. Zero/low values do not prove absence. Do not use as surveyed heights or engineering/3D measurements.",
        "osm_attribution": "© OpenStreetMap contributors; ODbL-1.0",
        "google_attribution": "Google Research Open Buildings Temporal v1; see source dataset terms and documentation",
    }

    def joined_feature(feature):
        props = dict(feature["properties"])
        sample = sample_by_key[feature_key(feature)]
        props.update({
            "height_evidence_type": "Google_modelled_single_pixel_not_measured",
            "google_building_fractional_count": sample["building_fractional_count"],
            "google_building_height_m_modelled": sample["building_height_m_modelled"],
            "google_building_presence_uncalibrated": sample["building_presence_uncalibrated"],
            "google_sample_lon": sample["lon"],
            "google_sample_lat": sample["lat"],
            "google_point_query_url": sample["query_url"],
            "google_height_warning": "Single-pixel model output at representative point; not a measured or validated building height",
        })
        return {"type": "Feature", "properties": props, "geometry": feature["geometry"]}

    all_joined = [joined_feature(f) for f in features]
    strict_joined = [joined_feature(f) for f in features if feature_key(f) in strict_keys]
    candidate_metadata = dict(candidates.get("metadata", {}))
    candidate_metadata["height_join"] = height_metadata
    strict_metadata = dict(strict.get("metadata", {}))
    strict_metadata["height_join"] = height_metadata
    dump("building-candidates-modelled-height.geojson", {"type": "FeatureCollection", "metadata": candidate_metadata, "features": all_joined})
    dump("campus-buildings-modelled-height.geojson", {"type": "FeatureCollection", "metadata": strict_metadata, "features": strict_joined})

    csv_fields = [
        "osm_type", "osm_id", "name", "building", "building_levels", "campus_containment",
        "area_m2_utm32737", "area_inside_campus_m2_utm32737", "campus_area_fraction",
        "sample_lon", "sample_lat", "google_building_fractional_count",
        "google_building_height_m_modelled", "google_building_presence_uncalibrated",
        "height_evidence_type", "google_point_query_url",
    ]
    with (ROOT / "modelled-height-samples.csv").open("w", newline="", encoding="utf-8") as handle:
        writer = csv.DictWriter(handle, fieldnames=csv_fields)
        writer.writeheader()
        for feature in all_joined:
            props = feature["properties"]
            writer.writerow({
                "osm_type": props.get("osm_type"),
                "osm_id": props.get("osm_id"),
                "name": props.get("name"),
                "building": props.get("building"),
                "building_levels": props.get("building:levels"),
                "campus_containment": props.get("campus_containment"),
                "area_m2_utm32737": props.get("area_m2_utm32737"),
                "area_inside_campus_m2_utm32737": props.get("area_inside_campus_m2_utm32737"),
                "campus_area_fraction": props.get("campus_area_fraction"),
                "sample_lon": props.get("google_sample_lon"),
                "sample_lat": props.get("google_sample_lat"),
                "google_building_fractional_count": props.get("google_building_fractional_count"),
                "google_building_height_m_modelled": props.get("google_building_height_m_modelled"),
                "google_building_presence_uncalibrated": props.get("google_building_presence_uncalibrated"),
                "height_evidence_type": props.get("height_evidence_type"),
                "google_point_query_url": props.get("google_point_query_url"),
            })

    def row(feature):
        p = feature["properties"]
        return {
            "osm_type": p.get("osm_type"), "osm_id": p.get("osm_id"), "name": p.get("name"),
            "building_levels": p.get("building:levels"), "containment": p.get("campus_containment"),
            "area_m2_utm32737": p.get("area_m2_utm32737"),
            "sample_lon": p.get("google_sample_lon"), "sample_lat": p.get("google_sample_lat"),
            "fractional_count": p.get("google_building_fractional_count"),
            "height_m_modelled_single_pixel": p.get("google_building_height_m_modelled"),
            "presence_uncalibrated": p.get("google_building_presence_uncalibrated"),
            "query_url": p.get("google_point_query_url"),
        }

    def stats(rows):
        heights = [r["height_m_modelled_single_pixel"] for r in rows]
        presence = [r["presence_uncalibrated"] for r in rows]
        return {
            "count": len(rows),
            "height_min_m_modelled": min(heights), "height_median_m_modelled": statistics.median(heights),
            "height_mean_m_modelled": statistics.mean(heights), "height_max_m_modelled": max(heights),
            "zero_height_count": sum(v == 0 for v in heights),
            "positive_height_count": sum(v > 0 for v in heights),
            "presence_min_uncalibrated": min(presence), "presence_max_uncalibrated": max(presence),
            "zero_presence_count": sum(v == 0 for v in presence),
            "presence_below_0_5_count": sum(v < 0.5 for v in presence),
            "presence_at_least_0_5_count": sum(v >= 0.5 for v in presence),
            "interpretation_warning": "Descriptive statistics of one modelled pixel per OSM polygon; not building-level or campus accuracy statistics",
        }

    all_rows = [row(f) for f in all_joined]
    strict_rows = [row(f) for f in strict_joined]
    summary = {
        "status": "modelled_point_samples_complete__not_measured_or_validated",
        "source": height_metadata,
        "all_candidates": stats(all_rows),
        "strictly_contained": stats(strict_rows),
        "named_features": [r for r in all_rows if r["name"] is not None],
        "level_tagged_features": [r for r in all_rows if r["building_levels"] is not None],
        "boundary_crossing_features": [r for r in all_rows if r["containment"] == "crosses_boundary"],
        "crossing_treatment": "Retained only in candidate outputs; excluded from strict output pending selection review; no clipping performed",
        "validation": checks,
        "remaining_limitations": [
            "Every OSM coordinate has not been independently re-fetched and compared; see validation.json and README.md",
            "No campus raster crop or valid polygon-zonal statistics were obtained",
            "No measured roof heights, campus drone/LiDAR survey, or campus-specific accuracy assessment was found",
            "Microsoft quadkey 300112113 exists in the 2026-11-12 manifest, but its 49.1 MB gzip partition could not be downloaded/decoded in this environment; no Microsoft campus values are claimed",
            "No validated LoD1/3D deliverable is produced from these single-pixel reads",
        ],
    }
    dump("modelled-height-summary.json", summary)
    dump("height-validation.json", {"status": "passed", "errors": [], "checks": checks, "scope": "Offline structural/join checks only; not independent coordinate transcription verification or real-world accuracy validation"})
    print(json.dumps({"status": "passed", "checks": checks, "outputs": ["building-candidates-modelled-height.geojson", "campus-buildings-modelled-height.geojson", "modelled-height-samples.csv", "modelled-height-summary.json", "height-validation.json"]}, indent=2))


if __name__ == "__main__":
    main()
