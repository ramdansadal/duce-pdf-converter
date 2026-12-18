# DUCE Chang’ombe campus geospatial extraction

**Status:** reproducible OSM candidate footprints plus completed Google modelled point reads; **not a surveyed height or validated 3D dataset**. A separately labelled schematic web viewer is available in [`../../campus-3d/`](../../campus-3d/README.md); it does not change this evidence status.

**Research date:** 2026-12-17. **Viewer/source update:** 2026-12-18.

**Campus boundary:** OpenStreetMap way `952873318`, not an official surveyed cadastral boundary.

## What is saved

| File | Meaning |
|---|---|
| `campus-boundary.geojson` | Saved OSM campus boundary, way `952873318`; WGS84 GeoJSON. |
| `building-ids.json` | Candidate inventory: 96 way IDs and relation `17303289`, with the Overpass source URL and OSM timestamp. |
| `geometry-queries.json` | Eight reproducible Overpass derived-geometry queries/URLs for the 96 ways. |
| `batches/batch-01.geojson` … `batch-08.geojson` | Derived closed LineString rings and original tags for the 96 ways. |
| `building-relation-17303289.geojson` | Resolved school multipolygon relation, including outer way `522018551` and inner way `1257350802`. |
| `building-candidates.geojson` | All 97 candidates with validity/containment tests, UTM areas, campus-area fractions, and representative sample points. |
| `campus-buildings.geojson` | Strict selection: 95 features fully contained by the saved campus boundary. |
| `height-sample-queries.json`, `height-remaining-queries.json` | The 97 exact TiTiler point-query URLs, including explicit band order. |
| `height-patches/batch-01.json` … `batch-07.json` | Manually recorded `[b1,b2,b3]` values from successful remaining-query responses. |
| `height-samples.json` | Combined source metadata and all 97 point reads; `read_count=97`, `pending_count=0`. |
| `building-candidates-modelled-height.geojson` | All 97 footprints joined to the explicitly labelled Google modelled point values. |
| `campus-buildings-modelled-height.geojson` | The strict 95 footprints joined to those values; crossing ways are not clipped or silently included. |
| `modelled-height-samples.csv` | Flat table of IDs, tags, containment, areas, sample coordinates, modelled values, and query URLs. |
| `modelled-height-summary.json` | Descriptive summaries and named/level-tagged/crossing tables, with limitations embedded. |
| `validation.json`, `height-validation.json` | Structural geometry and offline join checks. |
| `source-overpass/`, `source-spotcheck-validation.json` | Earlier normalized spot-checks plus the later supplied full boundary/96-way response; see the two distinct review scopes below. |
| `source-register.json` | Machine-readable source register, including the supplied Microsoft derivative and unresolved GBA/imagery leads. |
| `source-google/` | Normalized TiTiler COG info, Google Cloud Storage object metadata, the supplied manifest tile entry, and source notes. |
| `source-microsoft/` | Remotely supplied 152-feature bbox derivative; 61 features are wholly inside the working boundary and all height/confidence fields are null. |
| `FETCH-LINKS.md`, `fetch-links.json` | Exact small-response URLs for another person/agent to fetch; explicitly excludes the full COG and global datasets. |
| `build_dataset.py`, `merge_height_samples.py`, `join_height_samples.py`, `verify_source_spotcheck.py`, `make_fetch_links.py`, `build_schematic_3d.py` | Offline build, merge, join, spot-check, link-sheet, and schematic-viewer derivation scripts. |
| `../../campus-3d/` | Standalone schematic Three.js viewer, local metric data, GLB export, licenses, and repeatable tests; not a measured/validated 3D product. |

The GeoJSON files use longitude/latitude (EPSG:4326). Areas labelled `utm32737` were calculated after transformation to EPSG:32737; they are GIS calculations, not surveyed areas.

## Exact campus selection

The candidate inventory came from an Overpass area selection around OSM way `952873318`. Area selection alone does not prove that a polygon is wholly inside the campus, so `build_dataset.py` tests each reconstructed polygon against the saved boundary with Shapely.

- **97 candidates:** 96 unique ways plus relation `17303289`.
- **95 strictly contained features:** 94 ways plus the one relation.
- **Two crossing ways retained only in the candidate files:**
  - way `369467541`: campus-area fraction `0.998005` (587.136 m² of 588.309 m² inside, rounded GIS values);
  - way `1253923633`: campus-area fraction `0.097936` (2.324 m² of 23.731 m² inside, rounded GIS values).
- The strict output excludes both crossing ways. **No clipping has been performed**, and their treatment remains a selection-review decision. The second crossing way’s representative point is outside the campus, so its point read must not be interpreted as a campus-interior sample.
- No candidate was classified as wholly outside in the saved run; all 97 polygons were valid in the local checks.

The boundary bbox is `[39.2714062, -6.8519981, 39.2763581, -6.8468038]`. This is an OSM-derived working selection, not a legal boundary or proof of campus ownership.

## Google height evidence — modelled, single-pixel only

### Source and band mapping

The containing Google Research Open Buildings Temporal v1 COG is:

`https://storage.googleapis.com/open-buildings-temporal-data/v1/geotiffs/185c4_2023_06_30/tile_j3wgS2F4weQ.tif`

Google Cloud Storage metadata independently reports generation `1730368677909703` and size `1,389,320,812` bytes. TiTiler reports EPSG:32737 bounds `[523300, 9241212, 535800, 9253712]`, 25,000 × 25,000 float32 pixels, and nodata `-99`.

The explicit request order is `bidx=1&bidx=2&bidx=3`:

1. `building_fractional_count`;
2. `building_height`, in metres **relative to terrain** and modelled;
3. `building_presence`, an **uncalibrated** model output.

TiTiler’s multi-band response incorrectly labels every description `building_presence`; values are therefore mapped by the explicit `bidx` order and the COG band metadata, not by those descriptions. Single-band centre controls were used to check the mapping.

### Sampling method

For each of the 97 OSM footprints, the script uses its Shapely `representative_point()` (rounded to seven decimal places in the saved query) and reads:

`https://titiler.xyz/cog/point/{lon},{lat}?url={encoded COG}&bidx=1&bidx=2&bidx=3`

Every query URL is retained in `height-samples.json` and in the joined outputs. All 97 requests returned values. The values were manually recorded from successful `fetch_page` responses into the patch files/priority reads; these are not raw HTTP response archives.

**Interpretation limit:** one pixel at one representative point is not a polygon-zonal height, a measured roof height, or a validated building-level estimate. Google documents approximately 4 m effective resolution despite 0.5 m storage, possible misalignment/drift and merged buildings, and limited Global South height ground truth. Zero or low presence does not prove that an OSM building is absent. The uncalibrated presence band is not a probability.

No GET `/cog/statistics` result is used as campus or building statistics. Controlled requests with a campus bbox, an unrelated bbox, and no bbox returned identical whole-raster/resampled results; that endpoint ignored `bbox`. No valid campus raster crop or polygon-zonal statistics were obtained.

### Descriptive point-read summary (not campus accuracy statistics)

| Selection | Reads | Modelled height min / median / max (m) | Zero height | Presence < 0.5 | Presence ≥ 0.5 |
|---|---:|---:|---:|---:|---:|
| All 97 candidates | 97 | 0 / 4.5 / 26 | 17 | 32 | 65 |
| Strict 95 contained features | 95 | 0 / 4.5 / 26 | 17 | 31 | 64 |

These numbers merely describe the saved single-pixel reads. They are not estimated campus-wide building heights, detection accuracy, or a validated height distribution.

Named examples, also **modelled single-pixel values**:

| OSM way | Name | OSM `building:levels` | Google b2 modelled m | Google b3 uncalibrated |
|---|---|---:|---:|---:|
| `365657097` | Duce hall | `0` | 21.0 | 0.94 |
| `365657135` | Kipepeo Guest House | `1` | 4.0 | 0.70 |
| `369466908` | Duce dispensary | — | 4.0 | 0.82 |
| `1039591751` | jengo la mwendokasi | — | 4.0 | 0.94 |

Duce hall’s OSM `building:levels=0` is a tag anomaly/unknown convention, **not** a measured zero-height finding. None of the candidate properties contains `height`, `roof:height`, `building:height`, `roof:shape`, or `building:part` tags. OSM level tags are not converted into metres here.

## Later supplied-source review — 2026-12-18

Remote commit `36cdff8` supplied a full Overpass response, a Google manifest tile entry, and a Microsoft GeoJSON derivative. The viewer builder now repeats the offline checks and records them in `../../campus-3d/data/validation.json`:

- The supplied Overpass response has 97 unique ways: boundary `952873318` plus all 96 building ways. Its ID set, every coordinate array, and every tag set match the saved boundary and eight derived batches, with **zero geometry/tag mismatches**. Relation `17303289` is separate and retains its earlier spot-check. This was a supplied response compared offline, **not a new independent fetch or real-world positional-accuracy test**.
- The Google manifest entry concatenates to the already identified COG and is consistent with its recorded transform, dimensions, and band order. It adds provenance, not new height observations.
- The Microsoft file has 152 valid bbox-intersection polygons: 61 wholly contained by the working boundary, 91 outside, and zero crossing. All `height`/`confidence` values are null. Fifty-seven of the 61 intersect a strict OSM footprint; this is not an accuracy or completeness assessment. The raw partition and filtering method were not independently retrieved.

## Earlier priority spot-check scope

A fresh Overpass response (OSM base `2026-12-16T21:21:18Z`) was fetched for the 15 priority ways comprising all four named buildings, all 11 level-tagged ways, and both crossing ways. The saved normalized response was compared programmatically with the derived batches: all 15 coordinate arrays and tag sets matched. Fresh normalized responses for boundary way `952873318` and relation `17303289` also matched the saved boundary ring, relation outer/inner rings, member roles, and tags.

See `source-spotcheck-validation.json` and `source-overpass/`.

This is a **priority spot-check, not complete independent verification**. The normalized responses were manually transcribed from `fetch_page` chunks with formatting changed; the original derived batches were also manually transcribed. The other 81 way geometries have not been independently re-fetched and compared, and no check establishes real-world positional accuracy. Do not use these files for survey, legal, or engineering measurement without a complete source refresh and field/GIS validation.

## Other sources and unresolved leads

- **Microsoft GlobalMLBuildingFootprints:** the official `2026-11-12` manifest contains Tanzania quadkey `300112113`, with a 49.1 MB gzip GeoJSONL partition; the exact row/URL remains in `source-register.json`. Direct raw-partition retrieval failed here. A later remotely supplied derivative is now saved in `source-microsoft/`: 152 bbox-intersection features, 61 wholly contained by the working boundary, and **all height/confidence values null**. It is used only as an optional comparison outline layer, not as verified campus-only coverage, completeness, or height evidence. Microsoft heights, where present in other releases/features, are modelled estimates rather than field-measured roofs.
- **GBA:** the relevant Africa tile is `e035_s05_e040_s10`; only LFS pointers/limited metadata were obtained. No campus GBA LoD1 features or heights were extracted. GBA LoD1 heights would be modelled.
- **OpenAerialMap/context imagery:** one 2018 Maxar item (`5eac04b63295f300072a6d5f`) was found. Imagery, ground photographs, satellite mosaics, and contextual DUCE/ESIA material are not measured roof heights or campus-specific accuracy validation. No DUCE drone/LiDAR product was confirmed.
- **No measured or accuracy-validated LoD1/3D deliverable has been produced.** The separate `../../campus-3d/` viewer is explicitly schematic: positive single-pixel samples are labelled unverified, zero samples remain flat/flagged unknown rather than receiving invented heights, and a uniform mode is marked display-only. A defensible measured 3D product still needs measured DSM/LiDAR/field heights or appropriately validated polygon-zonal estimates with uncertainty, plus a decision on the two crossing footprints.

## Reproduction

From `/home/user/duce-pdf-converter`, with Shapely and pyproj available (the existing scratch environment is `/tmp/duce-py`):

```bash
PYTHONPATH=/tmp/duce-py python research/duce-campus/build_dataset.py
PYTHONPATH=/tmp/duce-py python research/duce-campus/join_height_samples.py
PYTHONPATH=/tmp/duce-py python research/duce-campus/build_schematic_3d.py
python research/duce-campus/verify_source_spotcheck.py
```

`merge_height_samples.py` documents how each recorded patch is merged into `height-samples.json`; the patches are already merged. The join script is offline and validates candidate/query/sample ID sets, exact saved coordinates, representative-point membership, containment, query band order/source COG, patch values, finite ranges, and strict-output IDs before writing outputs. `build_schematic_3d.py` additionally checks the later supplied full Overpass response against the boundary/all 96 ways, derives the local metric viewer data, and records Microsoft comparison counts and hashes. Viewer build/test commands are in `../../campus-3d/README.md`.

## Exact external fetch links

`FETCH-LINKS.md` contains clickable campus-sized Overpass JSON URLs, tiny Google metadata/point URLs, and the optional 49.1 MB Microsoft partition. `fetch-links.json` is the machine-readable equivalent. The full 1.39 GB Google COG and global Microsoft/GBA datasets are explicitly excluded; no large download is needed to review the current evidence.

## Attribution and appropriate use

- OSM data: **© OpenStreetMap contributors**, ODbL-1.0. Derived files retain source URLs and attribution.
- Google Open Buildings Temporal: Google Research; consult the linked dataset documentation/terms for reuse requirements.
- Microsoft: the supplied derivative is included with its provenance/filtering limitations; the raw gzip is not redistributed. GBA remains an unresolved lead with no campus features redistributed.

Use the strict GeoJSON as a reproducible **OSM working extraction**, and the height columns only as **labelled modelled point-sample evidence**. Neither is a surveyed campus cadastre, measured roof-height dataset, or validated 3D model.
