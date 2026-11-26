# DUCE Timetable PDF Converter & Weekly Pattern Planner

Offline-capable browser tool & PWA that converts DUCE teaching timetable PDFs (Science, Humanities, Education, Postgraduate) into structured `DATA` JSON and generates **clash-free weekly class attendance schedules** for students.

## Features
- **100% Client-Side & Offline**: Parses PDF `FlateDecode` streams locally using `DecompressionStream("deflate")` — zero uploads, works offline.
- **Multi-PDF Merging & JSON Import**: Upload multiple PDFs, import `duce-data.json`, or load the bundled Semester 1 2026/2027 dataset in one tap.
- **Clash-Free Weekly Class Pattern Generator**:
  - Select your enrolled courses and configure per-(course, type) attendance rules (`All`, `Pick 1/2/3`, `Skip`) and stream filters (`Only A/B`, `Prefer A/B`).
  - Add **Manual Seminars / Custom Sessions** locked into your base schedule.
  - Fast backtracking solver ranks **0-clash patterns** first (with lowest-clash fallback if unavoidable), factoring in preferred groups (`+20`) and minimizing empty gaps between classes (`-5/hr`).
  - Browse generated patterns (`Prev` / `Next`) on a Monday–Friday schedule view, copy text summary, or export JSON.
- **Export & App Patching**:
  - Copy `var DATA={...};` directly to clipboard
  - Download `duce-data.json` (minified or formatted)
  - Patch an existing `duce-venues` `index.html` directly and download the updated file ready to deploy
