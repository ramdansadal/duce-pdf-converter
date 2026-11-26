# DUCE Timetable PDF Converter

Offline-capable browser tool & PWA that converts DUCE teaching timetable PDFs (Science, Humanities, Education, Postgraduate) directly into the structured `DATA` JSON format used by [DUCE Venues](https://ramdansadal.github.io/duce-venues/).

## Features
- **100% Client-Side & Offline**: Parses PDF `FlateDecode` streams locally using the browser's `DecompressionStream` API — no files ever leave your device.
- **Multi-PDF Merging**: Upload Science, Humanities, Education, and Postgraduate PDFs together; automatically deduplicates and sorts sessions per venue/day.
- **Clash & Unknown Venue Detection**: Flags overlapping time slots in the same venue and highlights any unrecognized venue blocks.
- **One-Click Exports**:
  - Copy `var DATA={...};` directly to clipboard
  - Download `duce-data.json` (minified or formatted)
  - Patch an existing `duce-venues` `index.html` directly and download the updated file ready to deploy
