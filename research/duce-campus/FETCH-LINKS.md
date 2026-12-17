# Exact fetch links — small responses first

Prepared 2026-12-17. Save Overpass/TiTiler responses as `.json`. These links return campus-sized JSON or metadata; **do not download the full Google COG**.

## 1. OSM geometry (small JSON)

- [Campus boundary + all 96 building ways — one short Overpass JSON URL](https://ovp.dresel.systems/api-af/interpreter?data=%5Bout%3Ajson%5D%5Btimeout%3A60%5D%3Bway%28952873318%29%3Bmap_to_area-%3E.searchArea%3B%28way%28952873318%29%3Bway%5B%22building%22%5D%28area.searchArea%29%3B%29%3Bout%20tags%20geom%3B)
- [Tiny ID inventory check (97 ways = boundary + 96 buildings)](https://ovp.dresel.systems/api-af/interpreter?data=%5Bout%3Ajson%5D%5Btimeout%3A60%5D%3Bway%28952873318%29%3Bmap_to_area-%3E.searchArea%3B%28way%28952873318%29%3Bway%5B%22building%22%5D%28area.searchArea%29%3B%29%3Bout%20ids%3B)
- [Tiny count check (97 ways)](https://ovp.dresel.systems/api-af/interpreter?data=%5Bout%3Ajson%5D%5Btimeout%3A60%5D%3Bway%28952873318%29%3Bmap_to_area-%3E.searchArea%3B%28way%28952873318%29%3Bway%5B%22building%22%5D%28area.searchArea%29%3B%29%3Bout%20count%3B)
- [Campus boundary only — way 952873318](https://ovp.dresel.systems/api-af/interpreter?data=%5Bout%3Ajson%5D%3Bway%28952873318%29%3Bout%20tags%20geom%3B)
- [School relation 17303289 with member geometry](https://ovp.dresel.systems/api-af/interpreter?data=%5Bout%3Ajson%5D%3Brelation%2817303289%29%3Bout%20geom%3B)
- [Priority 15 ways (named, level-tagged, crossing)](https://ovp.dresel.systems/api-af/interpreter?data=%5Bout%3Ajson%5D%5Btimeout%3A60%5D%3B%28way%28365657097%29%3Bway%28365657135%29%3Bway%28369466908%29%3Bway%281039591751%29%3Bway%28365657096%29%3Bway%28365657121%29%3Bway%28365657103%29%3Bway%28365657116%29%3Bway%28365657129%29%3Bway%28365657184%29%3Bway%28369465865%29%3Bway%28369465866%29%3Bway%28365657175%29%3Bway%28369467541%29%3Bway%281253923633%29%3B%29%3Bconvert%20item%20%3A%3A%3D%3A%3A%2C%3A%3Ageom%3Dgeom%28%29%2C_osm_type%3Dtype%28%29%2Cosm_id%3Did%28%29%3Bout%20geom%3B)

The short campus-area URL was tested successfully: its count response is 97 ways (the boundary plus 96 building ways), and its ID response matches the saved inventory. It returns one HTTP JSON response; the Arena page reader may split its display into chunks. The explicit 96-ID fallback and eight older derived-geometry batch URLs are preserved in `fetch-links.json` and `geometry-queries.json` if needed.

## 2. Google metadata and tiny point responses

- [TiTiler COG info (band names, CRS, bounds, dimensions)](https://titiler.xyz/cog/info?url=https%3A%2F%2Fstorage.googleapis.com%2Fopen-buildings-temporal-data%2Fv1%2Fgeotiffs%2F185c4_2023_06_30%2Ftile_j3wgS2F4weQ.tif)
- [Google Cloud Storage object metadata (generation and byte size)](https://storage.googleapis.com/storage/v1/b/open-buildings-temporal-data/o/v1%2Fgeotiffs%2F185c4_2023_06_30%2Ftile_j3wgS2F4weQ.tif)
- [Google temporal manifest for the containing S2 cell](https://storage.googleapis.com/open-buildings-temporal-data/v1/manifests/19_EPSG_32737_2023_06_30.json)

The following point links return only a few JSON values. They reference the remote COG but do **not** download it. All 97 point URLs are in `height-samples.json`; the 16 priority URLs are also in `fetch-links.json`.

| Feature | Tiny TiTiler point JSON |
|---|---|
| way/365657096 | [open JSON](https://titiler.xyz/cog/point/39.2737229,-6.8511315?url=https%3A%2F%2Fstorage.googleapis.com%2Fopen-buildings-temporal-data%2Fv1%2Fgeotiffs%2F185c4_2023_06_30%2Ftile_j3wgS2F4weQ.tif&bidx=1&bidx=2&bidx=3) |
| way/365657097 — Duce hall | [open JSON](https://titiler.xyz/cog/point/39.2735404,-6.8500619?url=https%3A%2F%2Fstorage.googleapis.com%2Fopen-buildings-temporal-data%2Fv1%2Fgeotiffs%2F185c4_2023_06_30%2Ftile_j3wgS2F4weQ.tif&bidx=1&bidx=2&bidx=3) |
| way/365657121 | [open JSON](https://titiler.xyz/cog/point/39.2753904,-6.8516182?url=https%3A%2F%2Fstorage.googleapis.com%2Fopen-buildings-temporal-data%2Fv1%2Fgeotiffs%2F185c4_2023_06_30%2Ftile_j3wgS2F4weQ.tif&bidx=1&bidx=2&bidx=3) |
| way/365657103 | [open JSON](https://titiler.xyz/cog/point/39.2759429,-6.8514422?url=https%3A%2F%2Fstorage.googleapis.com%2Fopen-buildings-temporal-data%2Fv1%2Fgeotiffs%2F185c4_2023_06_30%2Ftile_j3wgS2F4weQ.tif&bidx=1&bidx=2&bidx=3) |
| way/365657116 | [open JSON](https://titiler.xyz/cog/point/39.2762091,-6.8504734?url=https%3A%2F%2Fstorage.googleapis.com%2Fopen-buildings-temporal-data%2Fv1%2Fgeotiffs%2F185c4_2023_06_30%2Ftile_j3wgS2F4weQ.tif&bidx=1&bidx=2&bidx=3) |
| way/365657129 | [open JSON](https://titiler.xyz/cog/point/39.275719,-6.8511084?url=https%3A%2F%2Fstorage.googleapis.com%2Fopen-buildings-temporal-data%2Fv1%2Fgeotiffs%2F185c4_2023_06_30%2Ftile_j3wgS2F4weQ.tif&bidx=1&bidx=2&bidx=3) |
| way/365657184 | [open JSON](https://titiler.xyz/cog/point/39.2753632,-6.8508091?url=https%3A%2F%2Fstorage.googleapis.com%2Fopen-buildings-temporal-data%2Fv1%2Fgeotiffs%2F185c4_2023_06_30%2Ftile_j3wgS2F4weQ.tif&bidx=1&bidx=2&bidx=3) |
| way/369465865 | [open JSON](https://titiler.xyz/cog/point/39.2756603,-6.8514328?url=https%3A%2F%2Fstorage.googleapis.com%2Fopen-buildings-temporal-data%2Fv1%2Fgeotiffs%2F185c4_2023_06_30%2Ftile_j3wgS2F4weQ.tif&bidx=1&bidx=2&bidx=3) |
| way/369465866 | [open JSON](https://titiler.xyz/cog/point/39.2752087,-6.8510562?url=https%3A%2F%2Fstorage.googleapis.com%2Fopen-buildings-temporal-data%2Fv1%2Fgeotiffs%2F185c4_2023_06_30%2Ftile_j3wgS2F4weQ.tif&bidx=1&bidx=2&bidx=3) |
| way/365657135 — Kipepeo Guest House | [open JSON](https://titiler.xyz/cog/point/39.2759314,-6.8509718?url=https%3A%2F%2Fstorage.googleapis.com%2Fopen-buildings-temporal-data%2Fv1%2Fgeotiffs%2F185c4_2023_06_30%2Ftile_j3wgS2F4weQ.tif&bidx=1&bidx=2&bidx=3) |
| way/365657175 | [open JSON](https://titiler.xyz/cog/point/39.2760811,-6.8502361?url=https%3A%2F%2Fstorage.googleapis.com%2Fopen-buildings-temporal-data%2Fv1%2Fgeotiffs%2F185c4_2023_06_30%2Ftile_j3wgS2F4weQ.tif&bidx=1&bidx=2&bidx=3) |
| way/369466908 — Duce dispensary | [open JSON](https://titiler.xyz/cog/point/39.2716466,-6.8507458?url=https%3A%2F%2Fstorage.googleapis.com%2Fopen-buildings-temporal-data%2Fv1%2Fgeotiffs%2F185c4_2023_06_30%2Ftile_j3wgS2F4weQ.tif&bidx=1&bidx=2&bidx=3) |
| way/369467541 | [open JSON](https://titiler.xyz/cog/point/39.2743571,-6.8487275?url=https%3A%2F%2Fstorage.googleapis.com%2Fopen-buildings-temporal-data%2Fv1%2Fgeotiffs%2F185c4_2023_06_30%2Ftile_j3wgS2F4weQ.tif&bidx=1&bidx=2&bidx=3) |
| way/1039591751 — jengo la mwendokasi | [open JSON](https://titiler.xyz/cog/point/39.2731849,-6.8472822?url=https%3A%2F%2Fstorage.googleapis.com%2Fopen-buildings-temporal-data%2Fv1%2Fgeotiffs%2F185c4_2023_06_30%2Ftile_j3wgS2F4weQ.tif&bidx=1&bidx=2&bidx=3) |
| way/1253923633 | [open JSON](https://titiler.xyz/cog/point/39.2743588,-6.8518587?url=https%3A%2F%2Fstorage.googleapis.com%2Fopen-buildings-temporal-data%2Fv1%2Fgeotiffs%2F185c4_2023_06_30%2Ftile_j3wgS2F4weQ.tif&bidx=1&bidx=2&bidx=3) |
| relation/17303289 | [open JSON](https://titiler.xyz/cog/point/39.2724476,-6.8491405?url=https%3A%2F%2Fstorage.googleapis.com%2Fopen-buildings-temporal-data%2Fv1%2Fgeotiffs%2F185c4_2023_06_30%2Ftile_j3wgS2F4weQ.tif&bidx=1&bidx=2&bidx=3) |

## 3. Optional Microsoft partition — 49.1 MB, not campus-only

- [Microsoft Tanzania quadkey 300112113 gzip GeoJSONL (49.1 MB)](https://bfppub.z5.web.core.windows.net/2026-11-12/global-buildings.geojsonl/RegionName=Tanzania/quadkey=300112113/part-00076-4b4e6876-7466-49a9-940f-834dab87ccde.c000.csv.gz)

This is the smallest official partition identified as containing the campus. It is **not** a campus-only extract, and no smaller official campus-only download endpoint was verified. Skip it if you want only tiny responses; the existing OSM/Google deliverables do not require it. Do not download Microsoft's global dataset or coverage GeoJSON.

## Do not fetch for this task

- The full Google COG (1,389,320,812 bytes). Use the metadata and point links above instead.
- Microsoft's global dataset, full manifest, or global coverage GeoJSON.
- A full GBA Africa tile; no small campus-specific GBA endpoint was verified.

Machine-readable URLs and notes are in `fetch-links.json`.
