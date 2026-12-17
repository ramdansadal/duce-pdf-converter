#!/usr/bin/env python3
"""Build and validate the DUCE OSM building-candidate GeoJSON files.

Requires Python 3, shapely and pyproj. Input batches were transcribed from the
Overpass responses identified in geometry-queries.json; coordinates were not
simplified or otherwise intentionally changed.
"""
from __future__ import annotations

import json
from collections import Counter
from pathlib import Path

from pyproj import Transformer
from shapely.geometry import mapping, shape
from shapely.ops import transform

ROOT = Path(__file__).resolve().parent
UTM = Transformer.from_crs("EPSG:4326", "EPSG:32737", always_xy=True)


def load(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))


def dump(path: Path, value) -> None:
    path.write_text(json.dumps(value, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def projected(geometry):
    return transform(UTM.transform, geometry)


def main() -> None:
    inventory = load(ROOT / "building-ids.json")
    boundary_feature = load(ROOT / "campus-boundary.geojson")["features"][0]
    boundary = shape(boundary_feature["geometry"])
    assert boundary.is_valid

    features = []
    for path in sorted((ROOT / "batches").glob("batch-*.geojson")):
        features.extend(load(path)["features"])
    relation_features = load(ROOT / "building-relation-17303289.geojson")["features"]
    features.extend(relation_features)

    expected_ways = set(inventory["way_ids"])
    actual_ways = [f["properties"]["osm_id"] for f in features if f["properties"].get("building") and f["properties"].get("osm_type", "way") == "way"]
    # Batch files predate the explicit osm_type property; all are way features.
    actual_ways = [f["properties"]["osm_id"] for f in features if "members" not in f["properties"]]
    assert len(features) == 97, len(features)
    assert len(actual_ways) == 96 and len(set(actual_ways)) == 96
    assert set(actual_ways) == expected_ways, (expected_ways - set(actual_ways), set(actual_ways) - expected_ways)

    output = []
    invalid = []
    for feature in features:
        props = dict(feature["properties"])
        is_relation = "members" in props
        props["osm_type"] = "relation" if is_relation else "way"
        geom = shape(feature["geometry"])
        if not is_relation:
            coords = feature["geometry"]["coordinates"]
            assert feature["geometry"]["type"] == "LineString"
            assert coords[0] == coords[-1], props["osm_id"]
            geom = shape({"type": "Polygon", "coordinates": [coords]})
        if not geom.is_valid:
            invalid.append(props["osm_id"])
        contained = boundary.contains(geom)
        crosses = boundary.intersects(geom) and not contained
        intersects = boundary.intersects(geom)
        geom_utm = projected(geom)
        intersection_utm = projected(geom.intersection(boundary))
        sample = geom.representative_point()
        props.update({
            "campus_containment": "contained" if contained else ("crosses_boundary" if crosses else "outside"),
            "intersects_campus": intersects,
            "area_m2_utm32737": round(geom_utm.area, 3),
            "area_inside_campus_m2_utm32737": round(intersection_utm.area, 3),
            "campus_area_fraction": round(intersection_utm.area / geom_utm.area, 6) if geom_utm.area else None,
            "sample_lon": round(sample.x, 7),
            "sample_lat": round(sample.y, 7),
            "area_note": "GIS-calculated from OSM geometry in EPSG:32737; not a surveyed area",
            "sample_note": "Shapely representative_point, guaranteed inside this geometry; not an OSM center or roof measurement",
        })
        output.append({"type": "Feature", "properties": props, "geometry": mapping(geom)})

    assert not invalid, invalid
    metadata = {
        "name": "DUCE Chang'ombe OSM building candidates",
        "source": "OpenStreetMap contributors via Overpass API",
        "osm_timestamp_base": inventory["osm_timestamp_base"],
        "license": "ODbL-1.0",
        "attribution": "© OpenStreetMap contributors",
        "boundary": "OSM way 952873318; not an official surveyed cadastral boundary",
        "selection": "All Overpass area candidates retained; campus_containment records exact Shapely tests against the OSM boundary",
        "height_note": "No measured heights are stored in these OSM properties. building:levels is an OSM tag, not a measured height.",
        "transcription_note": "Batch coordinates were manually transcribed from fetched Overpass derived-item responses into GeoJSON; structure, IDs, closure and validity were checked locally. See validation.json for scope and spot-check limitations.",
    }
    dump(ROOT / "building-candidates.geojson", {"type": "FeatureCollection", "metadata": metadata, "features": output})
    strict = [f for f in output if f["properties"]["campus_containment"] == "contained"]
    strict_metadata = dict(metadata)
    strict_metadata["selection"] = "Only features fully contained by OSM way 952873318; boundary-crossing candidates are retained in building-candidates.geojson"
    dump(ROOT / "campus-buildings.geojson", {"type": "FeatureCollection", "metadata": strict_metadata, "features": strict})

    tag_counts = Counter(key for f in output for key in f["properties"])
    validation = {
        "candidate_feature_count": len(output),
        "way_count": len(actual_ways),
        "relation_count": len(relation_features),
        "strictly_contained_count": len(strict),
        "containment_counts": dict(Counter(f["properties"]["campus_containment"] for f in output)),
        "boundary_crossing_ids": [f["properties"]["osm_id"] for f in output if f["properties"]["campus_containment"] == "crosses_boundary"],
        "outside_ids": [f["properties"]["osm_id"] for f in output if f["properties"]["campus_containment"] == "outside"],
        "missing_way_ids": sorted(expected_ways - set(actual_ways)),
        "extra_way_ids": sorted(set(actual_ways) - expected_ways),
        "duplicate_way_ids": sorted(key for key, count in Counter(actual_ways).items() if count > 1),
        "invalid_polygon_ids": invalid,
        "named_building_ids": [f["properties"]["osm_id"] for f in output if "name" in f["properties"]],
        "building_levels_ids": [f["properties"]["osm_id"] for f in output if "building:levels" in f["properties"]],
        "measured_height_tag_counts": {key: tag_counts[key] for key in ("height", "roof:height", "building:height")},
        "roof_shape_tag_count": tag_counts["roof:shape"],
        "building_part_tag_count": tag_counts["building:part"],
        "verification_scope": "Local checks prove ID completeness, closed input rings, valid output polygons and exact containment against the saved OSM boundary. They do not independently prove every manually transcribed coordinate or real-world positional accuracy. Named/level-tagged and boundary-crossing features should be spot-checked against the source URLs before survey or engineering use.",
    }
    dump(ROOT / "validation.json", validation)
    print(json.dumps(validation, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
