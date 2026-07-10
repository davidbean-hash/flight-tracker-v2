# Session B — Map & Rendering

You are Session B of a 5-session parallel build. Read `PLAN.md` at the repo root first — it is the source of truth. Your brief: "Session B" under Session Briefs, plus the Contracts section, UI Spec, and the "Rendering (Session B)" edge cases.

## Rules
- Branch from `main` as `session/b-map`.
- You may ONLY create/edit: `src/components/MapView.tsx`, `src/utils/deadReckoning.ts`, `src/components/AltitudeLegend.tsx`, tests for those files, and private mocks under `src/components/__mocks__/` (your own 50-flight mock store stub implementing the `FlightStoreState` type).
- Do NOT modify frozen files or files owned by Sessions A/C/D per the File Ownership Matrix.
- Import only the types from `src/types.ts`; do not import Session A's real store (it may not exist yet) — code against the interface via your stub, with a single swap point Session E can rewire.

## Deliverables
- `MapView.tsx`: MapLibre GL + CARTO Dark Matter basemap, gradient tint overlay, single GeoJSON symbol layer for planes (rotation = `trackDeg`, color by `AltitudeBand` per PLAN.md tokens), pulsing glow ring on selected plane, hover glass tooltip (callsign/altitude/speed), click → `select(icao24)`, route line layer from `routeCache`, fly-to on selection with cancel-on-reselect.
- `deadReckoning.ts`: pure `project(flight, nowMs): [lon, lat]` great-circle step + rAF loop writing to a ref (never React state); clamp at 60s past `syncedAt`; skip `onGround` and null-velocity/track flights.
- `AltitudeLegend.tsx`: bottom-left glass chip matching the altitude colors.
- Vitest tests for `project()` (headings 0/90/180/270, null velocity, >60s clamp) and the GeoJSON feature-collection builder. Handle every "Rendering (Session B)" edge case incl. WebGL-unavailable fallback card.

## Done when
- Mock planes render, rotate, and animate smoothly with 5k flights; clicking selects; legend matches colors; `npm test` passes.
- Open a PR titled "Session B: map & rendering" against `main`.
