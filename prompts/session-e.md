# Session E — Integration & End-to-End Verification

You are Session E, the integration session. Read `PLAN.md` at the repo root — it is the source of truth. Session B (`session/b-map`) is already merged into `main`. Sessions A, C, and D have opened PRs from branches `session/a-data`, `session/c-ui`, `session/d-static`.

## Steps
1. Merge into an integration branch `session/e-integration` in order: D → A → C (`main` already contains B). Frozen-file drift between branches is resolved in favor of PLAN.md.
2. Delete all `__mocks__` stubs and placeholder swap points; wire the real `flightStore`, `format.ts`, and components together in `src/App.tsx` (full layout per PLAN.md UI Spec) and start the poller on mount.
3. Replace the placeholder `App.tsx` content entirely; keep `src/main.tsx` as-is unless wiring requires changes.
4. Add Playwright and write e2e tests covering the full flow:
   - App loads → planes appear within 20s (live API through the Vite proxy)
   - Click a plane → panel opens with telemetry values (no NaN/undefined anywhere)
   - Search a callsign → map flies to the flight
   - Block the routes API (route interception) → panel shows "Route unavailable"
   - Mock a 429 states response → stale toast appears and UI keeps last data
   - Viewport 375px → panel renders as bottom sheet
5. Run everything: `npm test` (all unit tests from A–D), Playwright suite, `npm run build`. Fix integration bugs; do not weaken or delete any session's tests.
6. Write `README.md`: project overview, setup, `npm run dev`, architecture summary, OpenSky rate-limit notes, production CORS/proxy note (Netlify redirect replicating the `/opensky` dev proxy).

## Done when
- All unit + e2e tests green, build passes, `npm run dev` shows live animated planes end-to-end.
- Open a final PR titled "Session E: integration" against `main` with a summary of test results. A human reviews and merges.
