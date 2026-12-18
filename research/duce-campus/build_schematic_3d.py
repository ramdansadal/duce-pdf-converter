#!/usr/bin/env python3
"""Build the deterministic, local data file for the DUCE schematic 3D viewer.

This script creates a visualization derivative; it does not create measured heights or
validate real-world accuracy. Run from any directory with Shapely and pyproj available:

    PYTHONPATH=/tmp/duce-py python research/duce-campus/build_schematic_3d.py
"""

from __future__ import annotations

import hashlib
import json
import math
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Iterable

from pyproj import Transformer
from shapely import transform as transform_geometry
from shapely.geometry import shape

ROOT = Path(__file__).resolve().parents[2]
RESEARCH = ROOT / "research" / "duce-campus"
OUTPUT_DIR = ROOT / "campus-3d" / "data"
MODEL_PATH = OUTPUT_DIR / "campus-model.json"
VALIDATION_PATH = OUTPUT_DIR / "validation.json"

BOUNDARY_PATH = RESEARCH / "campus-boundary.geojson"
CANDIDATES_PATH = RESEARCH / "building-candidates-modelled-height.geojson"
MICROSOFT_PATH = RESEARCH / "source-microsoft" / "duce-campus-microsoft-buildings.geojson"
OVERPASS_PATH = RESEARCH / "source-overpass" / "campus-boundary-and-96-ways.json"
GOOGLE_MANIFEST_PATH = RESEARCH / "source-google" / "manifest-tile-entry.json"

GOOGLE_COG = (
    "https://storage.googleapis.com/open-buildings-temporal-data/v1/"
    "geotiffs/185c4_2023_06_30/tile_j3wgS2F4weQ.tif"
)
COORDINATE_PRECISION = 3  # millimetres in the local metre-based visualization CRS

COMPUTED_PROPERTIES = {
    "campus_containment",
    "intersects_campus",
    "area_m2_utm32737",
    "area_inside_campus_m2_utm32737",
    "campus_area_fraction",
    "sample_lon",
    "sample_lat",
    "area_note",
    "sample_note",
    "height_evidence_type",
    "google_building_fractional_count",
    "google_building_height_m_modelled",
    "google_building_presence_uncalibrated",
    "google_sample_lon",
    "google_sample_lat",
    "google_point_query_url",
    "google_height_warning",
}


def load_json(path: Path) -> Any:
    with path.open(encoding="utf-8") as handle:
        return json.load(handle)


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def rounded(value: float, digits: int = COORDINATE_PRECISION) -> float:
    result = round(float(value), digits)
    # Avoid serialized negative zero, which is needlessly confusing in a data exchange file.
    return 0.0 if result == 0 else result


def project_ring(
    ring: Iterable[Iterable[float]], transformer: Transformer, origin: tuple[float, float]
) -> list[list[float]]:
    projected: list[list[float]] = []
    for coordinate in ring:
        easting, northing = transformer.transform(coordinate[0], coordinate[1])
        point = [rounded(easting - origin[0]), rounded(northing - origin[1])]
        if not projected or point != projected[-1]:
            projected.append(point)
    if len(projected) > 1 and projected[0] == projected[-1]:
        projected.pop()
    if len(projected) < 3:
        raise ValueError(f"Ring has fewer than three distinct projected vertices: {projected}")
    return projected


def geometry_polygons(
    geometry: dict[str, Any], transformer: Transformer, origin: tuple[float, float]
) -> list[dict[str, Any]]:
    if geometry["type"] == "Polygon":
        polygon_coordinates = [geometry["coordinates"]]
    elif geometry["type"] == "MultiPolygon":
        polygon_coordinates = geometry["coordinates"]
    else:
        raise ValueError(f"Unsupported geometry type: {geometry['type']}")

    polygons: list[dict[str, Any]] = []
    for coordinates in polygon_coordinates:
        polygon = {
            "outer": project_ring(coordinates[0], transformer, origin),
            "holes": [project_ring(ring, transformer, origin) for ring in coordinates[1:]],
        }
        polygons.append(polygon)

        # Validate the exact rounded coordinates that the viewer will receive.
        shapely_polygon = shape(
            {
                "type": "Polygon",
                "coordinates": [
                    polygon["outer"] + [polygon["outer"][0]],
                    *[hole + [hole[0]] for hole in polygon["holes"]],
                ],
            }
        )
        if not shapely_polygon.is_valid or shapely_polygon.is_empty or shapely_polygon.area <= 0:
            raise ValueError("Rounded visualization polygon is empty or invalid")
    return polygons


def local_point(
    lon: float, lat: float, transformer: Transformer, origin: tuple[float, float]
) -> list[float]:
    easting, northing = transformer.transform(lon, lat)
    return [rounded(easting - origin[0]), rounded(northing - origin[1])]


def osm_tags(properties: dict[str, Any]) -> dict[str, Any]:
    return {
        key: value
        for key, value in properties.items()
        if key not in COMPUTED_PROPERTIES and not key.startswith("google_")
    }


def building_record(
    feature: dict[str, Any], transformer: Transformer, origin: tuple[float, float]
) -> dict[str, Any]:
    properties = feature["properties"]
    osm_type = properties["osm_type"]
    osm_id = int(properties["osm_id"])
    height = properties.get("google_building_height_m_modelled")
    presence = properties.get("google_building_presence_uncalibrated")
    fractional_count = properties.get("google_building_fractional_count")
    if not all(isinstance(value, (int, float)) and math.isfinite(value) for value in (height, presence, fractional_count)):
        raise ValueError(f"Missing/non-finite Google point sample for {osm_type}/{osm_id}")

    sample_lon = float(properties["google_sample_lon"])
    sample_lat = float(properties["google_sample_lat"])
    return {
        "id": f"{osm_type}/{osm_id}",
        "osmType": osm_type,
        "osmId": osm_id,
        "name": properties.get("name"),
        "tags": osm_tags(properties),
        "containment": properties["campus_containment"],
        "areaM2": properties["area_m2_utm32737"],
        "areaInsideCampusM2": properties["area_inside_campus_m2_utm32737"],
        "campusAreaFraction": properties["campus_area_fraction"],
        "polygons": geometry_polygons(feature["geometry"], transformer, origin),
        "labelPoint": local_point(sample_lon, sample_lat, transformer, origin),
        "sample": {
            "lon": sample_lon,
            "lat": sample_lat,
            "heightM": float(height),
            "presence": float(presence),
            "fractionalCount": float(fractional_count),
            "queryUrl": properties["google_point_query_url"],
            "heightStatus": "positive-modelled" if height > 0 else "zero-unknown",
            "presenceBand": "below-0.5" if presence < 0.5 else "at-least-0.5",
            "interpretation": "One modelled raster pixel at a representative point; not a measured or validated building height",
        },
    }


def polygon_iou(first: Any, second: Any) -> float:
    intersection = first.intersection(second).area
    if intersection <= 0:
        return 0.0
    union = first.area + second.area - intersection
    return intersection / union if union else 0.0


def microsoft_records(
    microsoft: dict[str, Any],
    boundary_wgs84: Any,
    strict_features: list[dict[str, Any]],
    transformer: Transformer,
    origin: tuple[float, float],
) -> tuple[list[dict[str, Any]], dict[str, int]]:
    project = lambda geometry: transform_geometry(
        geometry, lambda x, y: transformer.transform(x, y), interleaved=False
    )
    strict_utm = [
        (int(feature["properties"]["osm_id"]), project(shape(feature["geometry"])))
        for feature in strict_features
    ]

    records: list[dict[str, Any]] = []
    counts = {"supplied": 0, "contained": 0, "outside": 0, "crossing": 0, "withOsmIntersection": 0}
    for index, feature in enumerate(microsoft["features"]):
        counts["supplied"] += 1
        geometry_wgs84 = shape(feature["geometry"])
        if not geometry_wgs84.is_valid or geometry_wgs84.is_empty:
            raise ValueError(f"Invalid Microsoft feature at index {index}")
        if boundary_wgs84.contains(geometry_wgs84):
            containment = "contained"
            counts["contained"] += 1
        elif boundary_wgs84.intersects(geometry_wgs84):
            containment = "crossing"
            counts["crossing"] += 1
        else:
            containment = "outside"
            counts["outside"] += 1

        geometry_utm = project(geometry_wgs84)
        best_id: int | None = None
        best_iou = 0.0
        intersects_osm = False
        if containment == "contained":
            for osm_id, osm_geometry in strict_utm:
                if not geometry_utm.intersects(osm_geometry):
                    continue
                intersects_osm = True
                iou = polygon_iou(geometry_utm, osm_geometry)
                if iou > best_iou:
                    best_iou = iou
                    best_id = osm_id
            if intersects_osm:
                counts["withOsmIntersection"] += 1

        properties = feature.get("properties") or {}
        records.append(
            {
                "id": f"microsoft/{index}",
                "sourceIndex": index,
                "containment": containment,
                "areaM2": rounded(geometry_utm.area, 3),
                "heightM": properties.get("height"),
                "confidence": properties.get("confidence"),
                "intersectsOsm": intersects_osm,
                "bestOsmWayId": best_id,
                "bestIou": rounded(best_iou, 4),
                "polygons": geometry_polygons(feature["geometry"], transformer, origin),
            }
        )
    return records, counts


def supplied_overpass_check(boundary_collection: dict[str, Any]) -> dict[str, Any]:
    """Compare the later supplied full response with all derived way geometry/tags."""
    response = load_json(OVERPASS_PATH)
    elements = response.get("elements", [])
    response_ids = [int(element["id"]) for element in elements if element.get("type") == "way"]
    duplicate_ids = sorted({osm_id for osm_id in response_ids if response_ids.count(osm_id) > 1})
    source_by_id = {int(element["id"]): element for element in elements if element.get("type") == "way"}

    derived: dict[int, dict[str, Any]] = {}
    boundary_feature = boundary_collection["features"][0]
    boundary_properties = boundary_feature["properties"]
    derived[int(boundary_properties["osm_id"])] = {
        "coordinates": boundary_feature["geometry"]["coordinates"][0],
        "tags": {key: value for key, value in boundary_properties.items() if key not in {"osm_id", "osm_type"}},
    }
    for batch_path in sorted((RESEARCH / "batches").glob("batch-*.geojson")):
        for feature in load_json(batch_path)["features"]:
            properties = feature["properties"]
            osm_id = int(properties["osm_id"])
            if osm_id in derived:
                raise ValueError(f"Duplicate derived OSM way ID: {osm_id}")
            derived[osm_id] = {
                "coordinates": feature["geometry"]["coordinates"],
                "tags": {key: value for key, value in properties.items() if key not in {"osm_id", "osm_type"}},
            }

    geometry_mismatches: list[int] = []
    tag_mismatches: list[int] = []
    for osm_id in sorted(set(source_by_id) & set(derived)):
        element = source_by_id[osm_id]
        source_coordinates = [[point["lon"], point["lat"]] for point in element.get("geometry", [])]
        if source_coordinates != derived[osm_id]["coordinates"]:
            geometry_mismatches.append(osm_id)
        if element.get("tags", {}) != derived[osm_id]["tags"]:
            tag_mismatches.append(osm_id)

    expected_ids_match = (
        len(elements) == 97
        and len(response_ids) == 97
        and not duplicate_ids
        and set(source_by_id) == set(derived)
    )
    return {
        "generator": response.get("generator"),
        "timestampOsmBase": response.get("osm3s", {}).get("timestamp_osm_base"),
        "responseElements": len(elements),
        "uniqueResponseWayIds": len(source_by_id),
        "derivedBuildingWays": len(derived) - 1,
        "boundaryWayId": int(boundary_feature["properties"]["osm_id"]),
        "duplicateResponseIds": duplicate_ids,
        "missingIds": sorted(set(derived) - set(source_by_id)),
        "extraIds": sorted(set(source_by_id) - set(derived)),
        "expectedIdSetMatches": expected_ids_match,
        "geometryMismatchIds": geometry_mismatches,
        "tagMismatchIds": tag_mismatches,
        "zeroGeometryTagMismatches": expected_ids_match and not geometry_mismatches and not tag_mismatches,
        "scope": "Supplied response compared offline with the boundary and all 96 derived building ways; relation 17303289 is separate; not a new fetch or real-world accuracy check",
    }


def main() -> None:
    boundary_collection = load_json(BOUNDARY_PATH)
    candidates = load_json(CANDIDATES_PATH)
    microsoft = load_json(MICROSOFT_PATH)
    boundary_feature = boundary_collection["features"][0]
    boundary_wgs84 = shape(boundary_feature["geometry"])
    overpass_report = supplied_overpass_check(boundary_collection)
    if not overpass_report["zeroGeometryTagMismatches"]:
        raise ValueError(f"Supplied Overpass consistency check failed: {overpass_report}")

    forward = Transformer.from_crs("EPSG:4326", "EPSG:32737", always_xy=True)
    inverse = Transformer.from_crs("EPSG:32737", "EPSG:4326", always_xy=True)
    boundary_utm = transform_geometry(
        boundary_wgs84, lambda x, y: forward.transform(x, y), interleaved=False
    )
    min_x, min_y, max_x, max_y = boundary_utm.bounds
    origin = ((min_x + max_x) / 2.0, (min_y + max_y) / 2.0)
    origin_lon, origin_lat = inverse.transform(*origin)

    features = candidates["features"]
    strict_features = [f for f in features if f["properties"]["campus_containment"] == "contained"]
    crossing_features = [f for f in features if f["properties"]["campus_containment"] != "contained"]
    if (len(features), len(strict_features), len(crossing_features)) != (97, 95, 2):
        raise ValueError("Unexpected OSM candidate/strict/crossing counts")

    buildings = [building_record(feature, forward, origin) for feature in strict_features]
    crossing = [building_record(feature, forward, origin) for feature in crossing_features]
    ids = [building["id"] for building in buildings + crossing]
    if len(ids) != len(set(ids)):
        raise ValueError("Duplicate OSM feature IDs")

    microsoft_features, microsoft_counts = microsoft_records(
        microsoft, boundary_wgs84, strict_features, forward, origin
    )
    if microsoft_counts != {
        "supplied": 152,
        "contained": 61,
        "outside": 91,
        "crossing": 0,
        "withOsmIntersection": 57,
    }:
        raise ValueError(f"Unexpected Microsoft comparison counts: {microsoft_counts}")
    if any(feature["heightM"] is not None or feature["confidence"] is not None for feature in microsoft_features):
        raise ValueError("This viewer expects the supplied Microsoft extract's null height/confidence fields")

    boundary_polygons = geometry_polygons(boundary_feature["geometry"], forward, origin)
    local_bounds = [
        rounded(min_x - origin[0]),
        rounded(min_y - origin[1]),
        rounded(max_x - origin[0]),
        rounded(max_y - origin[1]),
    ]
    model = {
        "schemaVersion": 1,
        "title": "DUCE Chang’ombe — schematic 3D campus",
        "status": "SCHEMATIC_VISUALIZATION__NOT_SURVEYED__NOT_ACCURACY_VALIDATED",
        "crs": {
            "source": "EPSG:4326",
            "localProjected": "EPSG:32737",
            "units": "metres",
            "originEasting": rounded(origin[0], 6),
            "originNorthing": rounded(origin[1], 6),
            "originLon": origin_lon,
            "originLat": origin_lat,
            "viewerAxes": "x=east, y=up, z=-north; polygon coordinates are [x,north]",
            "coordinateRoundingM": 10 ** -COORDINATE_PRECISION,
            "bounds": local_bounds,
        },
        "provenance": {
            "researchDate": "2026-12-17",
            "osm": {
                "attribution": "© OpenStreetMap contributors",
                "license": "ODbL-1.0",
                "timestampBase": "2026-12-16T21:21:18Z",
                "boundaryWayId": 952873318,
                "boundaryName": boundary_feature["properties"].get("name"),
                "fullResponseFile": str(OVERPASS_PATH.relative_to(ROOT)),
                "note": "Working OSM extraction, not an official surveyed cadastral boundary",
            },
            "google": {
                "dataset": "Google Research Open Buildings Temporal v1",
                "date": "2023-06-30",
                "cog": GOOGLE_COG,
                "manifestFile": str(GOOGLE_MANIFEST_PATH.relative_to(ROOT)),
                "heightBand": "b2 building_height, modelled metres relative to terrain",
                "presenceBand": "b3 building_presence, uncalibrated model output",
                "warning": "Single-pixel point reads only; not polygon-zonal statistics, measured roofs, or campus-specific accuracy validation",
            },
            "microsoft": {
                "dataset": "Microsoft GlobalMLBuildingFootprints",
                "release": microsoft.get("metadata", {}).get("release", "2026-11-12"),
                "suppliedFile": str(MICROSOFT_PATH.relative_to(ROOT)),
                "rawPartitionRetrievedHere": False,
                "warning": "Supplied bbox-intersection derivative; filtering and completeness not independently verified; all height/confidence values are null",
            },
        },
        "counts": {
            "osmCandidates": len(features),
            "strictBuildings": len(buildings),
            "crossingBuildings": len(crossing),
            "namedStrictBuildings": sum(bool(building["name"]) for building in buildings),
            "zeroHeightSamplesStrict": sum(building["sample"]["heightM"] == 0 for building in buildings),
            "positiveHeightSamplesStrict": sum(building["sample"]["heightM"] > 0 for building in buildings),
            "microsoft": microsoft_counts,
        },
        "displayDefaults": {
            "heightMode": "sample",
            "uniformHeightM": 6.0,
            "verticalScale": 1.0,
            "zeroSampleDisplayM": 0.12,
            "warning": "The 0.12 m zero-sample slab and 6 m uniform mode are display devices only, not height observations",
        },
        "boundary": {
            "id": "way/952873318",
            "name": boundary_feature["properties"].get("name"),
            "polygons": boundary_polygons,
        },
        "buildings": buildings,
        "crossing": crossing,
        "microsoft": microsoft_features,
    }

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    serialized = json.dumps(model, ensure_ascii=False, sort_keys=True, separators=(",", ":")) + "\n"
    MODEL_PATH.write_text(serialized, encoding="utf-8")

    input_paths = [BOUNDARY_PATH, CANDIDATES_PATH, MICROSOFT_PATH, OVERPASS_PATH, GOOGLE_MANIFEST_PATH]
    validation = {
        "status": "passed__structure_and_derivation_only__not_real_world_accuracy",
        "validatedAtUtc": datetime.now(timezone.utc).isoformat(),
        "checks": {
            "osmCandidateCount97": len(features) == 97,
            "strictCount95": len(buildings) == 95,
            "crossingCount2": len(crossing) == 2,
            "uniqueOsmIds": len(ids) == len(set(ids)),
            "suppliedOverpassExpectedIdSetMatches": overpass_report["expectedIdSetMatches"],
            "suppliedOverpassZeroGeometryTagMismatches": overpass_report["zeroGeometryTagMismatches"],
            "allStrictSamplesPresent": all(building["sample"] for building in buildings),
            "allRoundedPolygonsValid": True,
            "microsoftCountsMatchSuppliedReview": True,
            "microsoftContainedWithAnyStrictOsmIntersection57": microsoft_counts["withOsmIntersection"] == 57,
            "allMicrosoftHeightAndConfidenceNull": True,
            "relationHolePreserved": any(
                building["osmType"] == "relation"
                and building["osmId"] == 17303289
                and sum(len(polygon["holes"]) for polygon in building["polygons"]) == 1
                for building in buildings
            ),
        },
        "suppliedOverpass": overpass_report,
        "inputSha256": {str(path.relative_to(ROOT)): sha256(path) for path in input_paths},
        "builderSha256": sha256(Path(__file__).resolve()),
        "outputSha256": hashlib.sha256(serialized.encode("utf-8")).hexdigest(),
        "outputBytes": len(serialized.encode("utf-8")),
        "limitations": [
            "Checks establish deterministic derivation and internal consistency, not positional or height accuracy",
            "Google values are modelled single-pixel reads, not measured building heights",
            "Microsoft geometries are a supplied derivative and are not merged into OSM buildings",
            "No drone, LiDAR, field-survey, or campus-specific 3D accuracy evidence is included",
        ],
    }
    if not all(validation["checks"].values()):
        raise ValueError(f"Validation failed: {validation['checks']}")
    VALIDATION_PATH.write_text(
        json.dumps(validation, ensure_ascii=False, indent=2, sort_keys=True) + "\n", encoding="utf-8"
    )

    print(f"Wrote {MODEL_PATH.relative_to(ROOT)} ({len(serialized.encode('utf-8')):,} bytes)")
    print(f"OSM: {len(buildings)} strict + {len(crossing)} crossing; named strict: {model['counts']['namedStrictBuildings']}")
    print(f"Height samples: {model['counts']['positiveHeightSamplesStrict']} positive, {model['counts']['zeroHeightSamplesStrict']} zero/unknown")
    print(f"Microsoft: {microsoft_counts}")
    print("Supplied Overpass: boundary + 96 ways, zero geometry/tag mismatches")
    print(f"SHA-256: {validation['outputSha256']}")
    print("All structural/derivation checks passed; this is not real-world accuracy validation")


if __name__ == "__main__":
    main()
