# DUCE Chang’ombe — schematic 3D campus viewer

A standalone, static Three.js viewer for reviewing the DUCE Chang’ombe OSM campus extraction in 3D. It is a **schematic massing visualization, not a surveyed digital twin, measured LoD1 product, or accuracy-validated model**.

The existing class-pattern planner is not modified. This folder can be deployed independently at any static-web subpath; all runtime paths are relative.

## Run

No npm install or build is needed for ordinary viewing because `app.js` and the compact local data are included.

```bash
cd campus-3d
python3 -m http.server 3000 --bind 0.0.0.0
```

Open the served address in a modern WebGL2-capable browser. Do not open `index.html` through `file://`; browser module and `fetch()` security rules require HTTP.

The initial page loads only its own HTML, CSS, JavaScript, and `data/campus-model.json`. It needs **no API key, GIS server, external tile service, Google COG download, or Microsoft gzip download**. External links are opened only when the user clicks them.

## Controls

- Drag to orbit, scroll/pinch to zoom, and right-drag or two-finger drag to pan.
- Select a building or one of the four named labels for OSM tags, GIS area, sample coordinates, exact source links, and height limitations.
- **Reset view** fits and centres the actual campus vertices. **Top / north** provides a north-up plan view.
- Keyboard shortcuts: `R` resets, `T` selects top view, `L` toggles labels, and `Escape` closes details/controls.
- **Export visible model (.glb)** downloads the current display mode, vertical scale, and visible review layers. The export is generated on demand and is not stored in Git.

## Height meaning — read before interpreting the model

| Mode / colour | What the viewer actually does |
|---|---|
| **Model sample**, teal | Extrudes the saved positive Google Open Buildings Temporal **band-2 single-pixel model value** at the footprint’s representative point. It is not a measured roof or polygon-zonal height. |
| **Model sample**, amber | Positive height sample whose uncalibrated band-3 presence value is below 0.5. This is a review flag, not an accuracy score or probability. |
| **Model sample**, grey | The saved height sample is zero. Zero is treated as **unknown**, not as a measured zero-height building. A **0.12 m display slab** keeps the footprint visible; that slab thickness is not evidence. |
| **Uniform 6 m**, blue | Gives every visible OSM footprint the same 6 m extrusion for layout only. It does not use a height observation. |
| **Vertical exaggeration** | Scales display geometry only. It does not improve the source data or make the result measured/validated. |

No façade, window, roof shape, or photographic appearance is inferred. Duce hall’s OSM `building:levels=0` remains labelled as a tag anomaly and is never converted to zero height.

## Layers and counts

- **95 strict OSM features:** wholly contained by working boundary way `952873318`; includes relation `17303289` with its inner courtyard preserved.
- **2 optional crossing ways:** `369467541` and `1253923633`, shown un-clipped for review and excluded by default.
- **4 named strict features:** Duce hall, Kipepeo Guest House, Duce dispensary, and jengo la mwendokasi.
- **Microsoft comparison:** 61 outlines wholly contained by the working boundary from the supplied 152-feature bbox-intersection derivative. Fifty-seven intersect at least one strict OSM footprint; this is a geometric comparison, not matching accuracy or completeness validation. Every supplied Microsoft `height` and `confidence` value is null. The layer is never merged into or used to extrude OSM buildings.

The campus boundary is an OSM working selection, not an official surveyed cadastral boundary.

## Files

| Path | Purpose |
|---|---|
| `index.html`, `styles.css` | Accessible responsive page and control layout |
| `src/main.js` | Scene, picking, labels, camera fitting, UI, and GLB export |
| `src/geometry.js` | Polygon holes, metric extrusion, display heights, colours, and selection |
| `app.js` | Generated static browser bundle; edit `src/`, not this file |
| `data/campus-model.json` | Deterministic 141,053-byte local metric derivative used by the viewer |
| `data/validation.json` | Structural/derivation checks plus input, builder, and output SHA-256 hashes |
| `tests/geometry.test.js` | Seven Node geometry/data tests |
| `tests/viewer.spec.js`, `playwright.config.js` | Four desktop/mobile/export browser tests |
| `THIRD_PARTY_NOTICES.md` | Three.js license and data/source notices |

Viewer coordinates are derived from EPSG:4326 into **EPSG:32737 metres**, centred on the working boundary. Polygon coordinates are `[x, north]`; the scene maps them to **x=east, y=up, z=−north**. Coordinates are rounded to 0.001 m for this visualization derivative and checked for validity after rounding.

## Rebuild and test

From the repository root, install Python Shapely/pyproj if they are not already available, then run:

```bash
python research/duce-campus/build_schematic_3d.py
cd campus-3d
npm ci
npm run build
npm run test:unit
npx playwright install chromium   # development-only browser download
npm run test:browser
```

In the existing research sandbox, the Python command is:

```bash
PYTHONPATH=/tmp/duce-py python research/duce-campus/build_schematic_3d.py
```

`npm run build:dev` creates an unminified bundle and source map for debugging. `node_modules/`, test outputs, and source maps are ignored by Git.

### Verified in this workspace

- Data derivation checks passed: 97 candidates = 95 strict + 2 crossing; unique IDs; valid rounded polygons; relation hole preserved; 78 positive and 17 zero strict samples; Microsoft counts and null fields confirmed.
- The later supplied Overpass response matched the boundary plus all 96 derived building ways with zero geometry/tag mismatches. This was an offline supplied-file comparison, not a new fetch or real-world accuracy test; relation `17303289` remains separate.
- Model SHA-256: `3200afd54ab0375142af8e1482c4c289b7c9f08f705220272b4004c4c1e380ad`.
- **7/7 Node tests passed.**
- **4/4 Playwright tests passed:** local-only desktop rendering, selections/modes/layers/top view, valid glTF 2.0 GLB download with warning metadata, and mobile framing/labels/controls/details.
- Browser checks reported no JavaScript errors or console warnings. Exported line overlays use `KHR_materials_unlit` materials.

These checks establish structure, deterministic derivation, and software behavior—not real-world positional or height accuracy.

## Source and scope notices

- OSM: **© OpenStreetMap contributors**, ODbL-1.0; OSM base `2026-12-16T21:21:18Z`.
- Google Research Open Buildings Temporal v1, `2023-06-30`: modelled point samples only; consult the dataset documentation/terms.
- Microsoft GlobalMLBuildingFootprints `2026-11-12`: a remotely supplied derivative is included for comparison. Its raw partition, filtering method, completeness, and property preservation were not independently verified here.
- No drone, LiDAR, field-survey, measured roof-height, or campus-specific 3D accuracy evidence is included.

This was built as a standalone review artifact on the current handoff branch. **No commit, push, or transfer to `ramdansadal/silver-enigma` has been performed.**
