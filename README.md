# DUCE Class Pattern Planner

Offline-capable PWA for DUCE students to build **clash-free weekly class attendance schedules** from the official Semester 1 2026/2027 timetable.

## Features
- **Instant Offline Load**: Automatically loads the Semester 1 2026/2027 timetable (`duce-data.json`) and works 100% offline.
- **Smart Course Code Matching**: Normalizes spacing variations (e.g. `MT 120`, `MT1 20`, and `MT120` merge cleanly into `MT120`) and shows all 250+ courses.
- **Flexible Attendance Rules**: Configure per-`(course, type)` rules (`Attend All`, `Pick 1–4 / week`, `Skip Category`) and stream filters (`Only A/B`, `Prefer A/B`).
- **Manual Seminars / Custom Classes**: Add custom seminars or extra sessions locked into your base schedule.
- **Backtracking Pattern Solver**: Ranks 0-clash weekly patterns first (with lowest-clash fallback if unavoidable), factoring in preferred groups (`+20`) and minimizing idle gaps between classes (`-5/hr`).
