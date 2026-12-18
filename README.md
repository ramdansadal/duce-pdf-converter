# DUCE Class Pattern Planner

Offline-capable PWA for DUCE students to build **clash-free weekly class attendance schedules** from the official Semester 1 2026/2027 timetable.

## Features
- **Instant Offline Load**: Automatically loads the Semester 1 2026/2027 timetable (`duce-data.json`) and works 100% offline.
- **Smart Course Code Matching**: Normalizes spacing variations (e.g. `MT 120`, `MT1 20`, and `MT120` merge cleanly into `MT120`) and shows all 250+ courses.
- **Flexible Attendance Rules**: Configure per-`(course, type)` rules (`Attend All`, `Pick 1–4 / week`, `Skip Category`) and stream filters (`Only A/B`, `Prefer A/B`).
- **Manual Seminars / Custom Classes**: Add custom seminars or extra sessions locked into your base schedule.
- **Backtracking Pattern Solver**: Ranks 0-clash weekly patterns first (with lowest-clash fallback if unavoidable), factoring in preferred groups (`+20`) and minimizing idle gaps between classes (`-5/hr`).
- **Timetable Checks**: Imported JSON is validated, duplicate slots are ignored, and overlapping assignments to the same venue are surfaced for review.
- **Step-by-Step Workspace**: Move between course selection, extra sessions, and schedule generation in dedicated in-app pages.

PDF extraction runs locally and is tuned to DUCE timetable layouts. If a PDF has an unsupported layout, the app reports that it could not recognize its sessions instead of marking the import as successful.

## Technology
This project intentionally uses **HTML, CSS, and vanilla JavaScript** as a static Progressive Web App. That is a good fit for a small offline-first tool: there is no build step, framework download, or runtime server, and the timetable planner remains easy to install and use from GitHub Pages. The interface uses native system fonts and locally cached assets so its core experience does not depend on a third-party font CDN.

The refreshed interface uses a restrained campus-green palette, responsive layouts, accessible focus states, and both light and dark themes. To run it locally, serve this directory with any static HTTP server (for example, `python3 -m http.server 8000`) and open the served address in a browser.

## Standalone DUCE 3D schematic prototype

[`campus-3d/`](campus-3d/index.html) is a separate interactive Three.js massing study using the saved OSM campus footprints. It includes named labels, selectable source details, optional crossing/Microsoft review layers, and GLB export. **It is not a surveyed or accuracy-validated digital twin**: Google heights are unverified single-pixel model samples, zero samples are flagged unknown, and the uniform-height mode is display-only. The planner above is unchanged. See [`campus-3d/README.md`](campus-3d/README.md) for controls, rebuilding, tests, and source limitations.
