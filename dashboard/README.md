# Merlot Climate Workspace UI

A standalone React dashboard prototype alongside the existing DUCE planner. The existing offline-first planner at the repository root remains unchanged.

## Structure

- `index.html` — Vite entry document for the dashboard.
- `src/main.jsx` — React bootstrap and global stylesheet entry.
- `src/Sidebar.jsx` — collapsible/searchable navigation, Analyze sub-navigation, usage card, and Ava Patel profile.
- `src/Dashboard.jsx` — dashboard page, required stats, section-specific sample series, and responsive Recharts chart.
- `src/styles.css` — responsive burgundy/charcoal design system, mobile layouts, reduced-motion support, and print styles.

## Run locally

```sh
npm install
npm run dev
```

Run these commands from this `dashboard/` directory. `npm run build` creates the production bundle in `dashboard/dist/`.

All UI icons and charts are bundled locally; the dashboard does not load external fonts or image assets.
