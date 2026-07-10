# Session A — Data Layer (poller, store, API client)

You are Session A of a 5-session parallel build. Read `PLAN.md` at the repo root first — it is the source of truth. Your brief: "Session A" under Session Briefs, plus the Contracts section and the "Data (Session A)" edge cases.

## Rules
- Branch from `main` as `session/a-data`.
- You may ONLY create/edit: `src/store/flightStore.ts`, `src/services/openskyApi.ts`, `src/services/poller.ts`, tests for those files, and private mocks under `src/services/__mocks__/`.
- Do NOT modify frozen files (`src/types.ts`, configs, `package.json` deps beyond what exists) or any file owned by Sessions B/C/D per the File Ownership Matrix.
- Implement `FlightStoreState` exactly as declared in `src/types.ts`.

## Deliverables
- `openskyApi.ts`: typed fetchers with `AbortController` + 10s timeout for `/opensky/states/all` (US bbox per PLAN.md), `/opensky/routes?callsign=`, `/opensky/metadata/aircraft/icao/{icao24}`. Document OpenSky's positional state-vector array indices.
- `flightStore.ts`: Zustand store implementing the contract.
- `poller.ts`: 15s interval, single in-flight request, exponential backoff (15→30→60s cap) on 429/5xx honoring `X-Rate-Limit-Retry-After-Seconds`, `visibilitychange` pause/resume, immediate poll on resume.
- Vitest tests covering every "Data (Session A)" edge case in PLAN.md.

## Done when
- `npm test` passes.
- A small headless verification (run once, then delete or keep under `scripts/`) polls the real API and logs ≥500 parsed flights.
- Open a PR titled "Session A: data layer" against `main`.
