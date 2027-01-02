# AGENTS.md — DUCE Class Pattern Planner

Offline-capable static PWA for generating clash-free weekly DUCE class attendance patterns.

- **Repo Path**: `/data/data/com.termux/files/home/CODE/duce-pdf-converter` (symlinked at `~/duce-pdf-converter` in Termux home)
- **Remote / Hosting**: `https://github.com/ramdansadal/duce-timetable-parser` (GitHub Pages from `main` branch `/`)
- **Key Files**:
  - `index.html`: Single-file app UI, solver, and styles
  - `duce-data.json`: Semester timetable dataset loaded by the app
  - `sw.js`: Service worker (`duce-pdf-converter-v13`) — bump cache version `C` and update array `F` if adding/renaming cached assets
  - `manifest.webmanifest`, `icon-192.png`, `icon-512.png`, `README.md`
- **Workflow & Rules**:
  - Use relative paths (`./...`) for GitHub Pages subpath (`/duce-timetable-parser/`) compatibility.
  - Run `asset-prep audit .` before pushing if assets changed.
  - Stage only changed files explicitly (`git add <file>`), commit, and push to `main`.
