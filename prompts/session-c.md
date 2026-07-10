# Session C — UI Shell (panels, search, chrome)

You are Session C of a 5-session parallel build. Read `PLAN.md` at the repo root first — it is the source of truth. Your brief: "Session C" under Session Briefs, plus the Contracts section, UI Spec, and the "UI (Session C)" edge cases.

## Rules
- Branch from `main` as `session/c-ui`.
- You may ONLY create/edit: `src/components/TopBar.tsx`, `src/components/SearchBar.tsx`, `src/components/FlightPanel.tsx`, `src/components/TelemetryGrid.tsx`, `src/components/Toast.tsx`, tests for those files, a demo/preview page in your own file, and private mocks under `src/components/__mocks__/ui/` (your own mock store stub implementing `FlightStoreState`).
- Do NOT modify frozen files or files owned by Sessions A/B/D per the File Ownership Matrix.
- Code against the `FlightStoreState` type from `src/types.ts` via your stub, with a single swap point Session E can rewire. For formatters (`mToFt`, etc.) owned by Session D, declare thin local placeholders in your mock dir that Session E will replace with `src/utils/format.ts` imports.

## Deliverables (style per PLAN.md UI Spec — vibrant gradient/glass, Framer Motion)
- `TopBar.tsx`: SkyPulse gradient brand, pulsing LIVE dot driven by `status` (green live / amber stale / red error), animated flight count, countdown ring from `nextSyncAt`.
- `SearchBar.tsx`: 150ms debounce, matches callsign prefix + airline name, keyboard navigation, Esc clears, "No flights found" empty state.
- `FlightPanel.tsx`: 380px slide-in glass card (bottom sheet under 768px) — callsign + airline badge, route block with fallbacks ("Route unavailable", raw ICAO when airport unknown), aircraft block, footer "synced Xs ago" ticker.
- `TelemetryGrid.tsx`: 2×2 glass tiles (altitude ft, speed kts, heading compass, vertical rate fpm), nulls render as '—', never NaN.
- `Toast.tsx`: amber stale / red error banners with retry countdown.
- Vitest tests: search filter/debounce, every panel fallback state, countdown math. Handle every "UI (Session C)" edge case.

## Done when
- Your demo page renders every component in every state (loading/live/stale/error, cache hit/pending/unavailable); `npm test` passes.
- Open a PR titled "Session C: UI shell" against `main`.
