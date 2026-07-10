# US Live Flight Tracker — Parallel Devin Sessions

Build a React + MapLibre web app with a vibrant gradient/glass UI showing all active US flights in real time from OpenSky (anonymous), implemented via 4 fully parallel Devin cloud sessions coding against a frozen contracts spec, plus 1 integration session that merges and verifies.

## Execution Model

- **Sessions A–D start simultaneously**, each on its own branch (`session/a-data`, `session/b-map`, `session/c-ui`, `session/d-static`), each owning a disjoint set of files (zero overlap).
- **The contracts in this plan are frozen** — every session copies `src/types.ts` and the store interface *verbatim* from this doc. Identical files merge cleanly; no session may edit another session's files.
- Each session develops against **mock data / stub imports** so it runs standalone; Session E swaps stubs for real modules, merges, and verifies end-to-end.
- Paste each session brief (below) plus the **Contracts** and **Edge Cases** sections into the corresponding Devin session.

## Tech Stack

- **Frontend**: React 18 + Vite 5 + TypeScript (strict mode)
- **State**: Zustand — single `flightStore` acts as the app-wide source of truth
- **Styling**: TailwindCSS 3, custom glass utilities, Framer Motion for panel/marker animations, Lucide icons, Inter (UI) + JetBrains Mono (flight data) via Fontsource
- **Map**: MapLibre GL JS with the free CARTO "Dark Matter" raster/vector basemap (no API key)
- **Data**: OpenSky Network REST API, anonymous (no key)
- **Project location**: `/Users/davidbean/CascadeProjects/flight-tracker-v2`

## Contracts (FROZEN — copy verbatim into every session)

### `src/types.ts`

```ts
export interface Flight {
  icao24: string;            // lowercase hex, unique key
  callsign: string | null;   // trimmed, uppercased, null if empty after trim
  originCountry: string;
  lon: number; lat: number;  // guaranteed non-null (filtered upstream)
  baroAltitudeM: number | null;
  velocityMs: number | null;
  trackDeg: number | null;   // 0-360, clockwise from north
  verticalRateMs: number | null;
  onGround: boolean;
  syncedAt: number;          // epoch ms of the poll that produced this fix
  missedPolls: number;       // consecutive polls absent (0 = fresh)
}

export interface AircraftMeta {
  model: string | null; manufacturer: string | null;
  registration: string | null; typeCode: string | null;
}

export interface Route {
  originIcao: string; destIcao: string;
  originName: string | null; destName: string | null;      // from airports table
  originCity: string | null; destCity: string | null;
  originCoords: [number, number] | null;                    // [lon, lat]
  destCoords: [number, number] | null;
}

export type SyncStatus = 'loading' | 'live' | 'stale' | 'error';
export type AltitudeBand = 'ground' | 'low' | 'mid' | 'high'; // <0.5km on-ground, <3000m, 3000-9000m, >9000m

export interface FlightStoreState {
  flights: Map<string, Flight>;
  status: SyncStatus;
  lastSyncAt: number | null;
  nextSyncAt: number | null;
  selectedIcao24: string | null;
  searchQuery: string;
  altitudeFilter: AltitudeBand | null;
  metadataCache: Map<string, AircraftMeta | 'unavailable'>;
  routeCache: Map<string, Route | 'unavailable'>;
  // actions
  applySync(flights: Flight[], at: number): void;   // upsert + increment missedPolls + evict at >=2
  setStatus(s: SyncStatus): void;
  select(icao24: string | null): void;
  setSearch(q: string): void;
  setAltitudeFilter(b: AltitudeBand | null): void;
  cacheMeta(icao24: string, m: AircraftMeta | 'unavailable'): void;
  cacheRoute(callsign: string, r: Route | 'unavailable'): void;
}
```

### Shared conventions

- **API base**: all OpenSky calls go to `/opensky/*`; `vite.config.ts` proxies to `https://opensky-network.org/api/*` with `changeOrigin: true`.
- **US bbox**: `lamin=24.5&lomin=-125&lamax=49.5&lomax=-66.9` (excludes AK/HI by design; note in README).
- **Units**: store metric (m, m/s); ALL display formatting via `utils/format.ts` (ft, kts, fpm, compass point).
- **Altitude colors**: ground `#FBBF24` amber / low `#F472B6` pink / mid `#A78BFA` violet / high `#22D3EE` cyan.
- **Mock fixture**: every session that needs flight data creates its own private mock under its own directory (e.g. `src/services/__mocks__/`, `src/components/__mocks__/`) with 50 flights spanning all edge cases — never a shared mock file.
- **Store singleton**: `src/store/flightStore.ts` is owned by Session A; Sessions B/C import only the `FlightStoreState` type and code against a local stub store they create in their own mock dir.

## Architecture: Source of Truth

One Zustand store, one poller — everything renders off the store, never off raw fetches.

- **Poller** (Session A): `setInterval` 15s → `GET /opensky/states/all?<bbox>`; upsert by `icao24`; evict after 2 missed polls; 429/5xx → backoff 15s→30s→60s (cap), `status:'stale'`, keep last data.
- **Dead reckoning** (Session B): rAF loop projects planes from `syncedAt` fix using `velocityMs` + `trackDeg`; positions kept in a ref (not React state); rendered via one MapLibre GeoJSON symbol layer with a single `setData` per frame (handles 3–5k planes).
- **Enrichment** (Session A fetchers, Session C consumption): on selection, fetch `/opensky/routes?callsign=` and `/opensky/metadata/aircraft/icao/{icao24}`; cache results *and* failures (`'unavailable'`) to avoid refetch loops.

## UI Spec — Vibrant Gradient / Glass

**Design tokens** (Tailwind config):
- Background gradient: `#0B1026 → #1B1240 → #2D1B4E` (deep navy → indigo → purple)
- Accents: electric cyan `#22D3EE`, violet `#A78BFA`, hot pink `#F472B6`, amber `#FBBF24`
- Glass panels: `bg-white/[0.06]`, `backdrop-blur-xl`, `border border-white/10`, `rounded-2xl`, soft `shadow-[0_8px_32px_rgba(0,0,0,0.4)]`

**Layout**:
1. **Full-bleed map** (CARTO Dark Matter) tinted to match the gradient via a low-opacity overlay.
2. **Top bar** (floating glass pill, centered): app name "SkyPulse" with gradient text, pulsing green "LIVE" dot, animated plane counter (`~4,200 aircraft`), countdown ring to next sync.
3. **Search bar** (glass, top-left): filter by callsign or airline with instant results dropdown; selecting flies the map to that plane.
4. **Plane markers**: plane glyph rotated to heading, colored by altitude gradient — ground/amber → low/pink → mid/violet → high/cyan; selected plane gets a pulsing glow ring; hover shows a mini glass tooltip (callsign, altitude, speed).
5. **Detail panel** (right, 380px, Framer Motion slide-in glass card):
   - Header: callsign in mono + airline name badge with gradient border
   - Route block: `ORIGIN ✈ DEST` codes with city names, animated dashed great-circle line drawn on the map in cyan→pink gradient
   - Aircraft: model, manufacturer, registration, origin country flag emoji
   - Live telemetry grid (2×2 glass tiles, mono font, updating every frame): altitude (ft), ground speed (kts), heading (° + compass), vertical rate (↑/↓ fpm)
   - Footer: "Last synced Xs ago" relative timestamp
6. **Altitude legend** (bottom-left glass chip) + **filter chips** (airline, altitude band).
7. **States**: skeleton shimmer on first load; amber "Data stale — retrying" toast on backoff; graceful "Route unavailable" fallback.

## File Ownership Matrix (no session touches another's files)

| Path | Owner |
|---|---|
| `src/types.ts`, `src/styles/index.css`, `tailwind.config.js`, `vite.config.ts`, `index.html`, `package.json`, `tsconfig.json` | Identical in all branches (copied verbatim from this plan / a shared scaffold gist); E resolves any drift |
| `src/store/flightStore.ts`, `src/services/openskyApi.ts`, `src/services/poller.ts` | **A** |
| `src/components/MapView.tsx`, `src/utils/deadReckoning.ts`, `src/components/AltitudeLegend.tsx` | **B** |
| `src/components/{TopBar,SearchBar,FlightPanel,TelemetryGrid,Toast}.tsx` | **C** |
| `src/data/airlines.ts`, `src/data/airports.ts`, `src/utils/format.ts` | **D** |
| `src/App.tsx`, `src/main.tsx`, `README.md`, e2e tests | **E** (integration) |

## Session Briefs

### Session A — Data Layer (poller, store, API client)
- Implement `openskyApi.ts` (typed fetchers with `AbortController` + 10s timeout), `flightStore.ts` (exact `FlightStoreState` contract), `poller.ts` (15s interval, backoff, visibility-aware pause).
- Parse raw OpenSky state vectors (positional array format — index-based, document each index).
- **Tests (Vitest)**: state-vector parsing incl. all null fields; eviction after 2 missed polls; backoff schedule; 429/5xx/network-error paths; malformed JSON; empty `states: null` response.
- **Done when**: `npm test` green; a headless script polls real API once and logs ≥500 parsed flights.

### Session B — Map & Rendering
- `MapView.tsx`: MapLibre + CARTO Dark Matter, gradient tint overlay, plane symbol layer (rotation = `trackDeg`, color by `AltitudeBand`), selected-plane pulsing glow ring, hover tooltip, click → `select(icao24)`, route line layer (reads `routeCache` for selected flight), fly-to on selection.
- `deadReckoning.ts`: pure function `project(flight, nowMs): [lon, lat]` (great-circle step) + rAF loop writing to a ref; clamp projection at 60s past `syncedAt` (stop extrapolating stale fixes); skip `onGround` and null-velocity flights.
- Develop against own 50-flight mock store stub.
- **Tests**: `project()` math (heading 0/90/180/270, null velocity, >60s clamp); marker feature-collection builder.
- **Done when**: mock planes render, rotate, animate at 60fps; clicking selects; legend matches colors.

### Session C — UI Shell (panels, search, chrome)
- `TopBar` (SkyPulse gradient brand, pulsing LIVE dot driven by `status`, animated count, sync countdown ring from `nextSyncAt`), `SearchBar` (debounced 150ms, matches callsign prefix + airline name, keyboard nav, Esc clears), `FlightPanel` (Framer Motion slide-in; route block, aircraft block, 2×2 telemetry grid, relative "synced Xs ago" ticker; skeleton shimmer while route/meta fetch pending; "Route unavailable" / "Aircraft info unavailable" fallbacks), `TelemetryGrid`, `Toast` (stale/error banners).
- Develop against own mock store stub with all `SyncStatus` values and cache states (`hit`, `pending`, `'unavailable'`).
- **Tests**: search filtering/debounce; panel renders each fallback state; countdown ring math.
- **Done when**: Storybook-style demo page (own file) shows every component in every state.

### Session D — Static Data & Formatting
- `airlines.ts`: ≥150 ICAO 3-letter prefixes → `{name, icao}`; `lookupAirline(callsign)` handles null, <3 chars, numeric-only, unknown prefix (→ null).
- `airports.ts`: top ~200 US airports `{icao, iata, name, city, lon, lat}`; `lookupAirport(icao)` case-insensitive.
- `format.ts`: `mToFt`, `msToKts`, `msToFpm` (signed, arrow), `degToCompass` (16-point), `relativeTime`, thousands separators; all handle null → `'—'`.
- **Tests**: every formatter incl. null/negative/zero; airline edge callsigns (`N123AB` GA tail numbers → null, `DAL1` short, lowercase input).
- **Done when**: 100% test pass; tables spot-checked for accuracy.

### Session E — Integration (starts after A–D open PRs)
- Merge order: D → A → B → C (least → most dependent). Delete all `__mocks__` stubs; wire real store into `MapView` + UI components in `App.tsx`; resolve any contract drift in favor of this plan.
- Full-flow verification with **Playwright**: app loads → planes appear ≤20s → click plane → panel shows telemetry → search flies to flight → kill network (route API) → panel shows fallback → simulate 429 → stale toast appears.
- Lighthouse pass (perf ≥85 desktop), README with run instructions.
- **Done when**: `npm run dev` shows live planes end-to-end; all unit + e2e tests green on `main`.

## Edge Case Catalog (each owning session must handle + test)

### Data (Session A)
- `states: null` or empty array (quiet period / API hiccup) → keep previous flights, mark stale after 2 empty polls.
- Null lat/lon in a state vector → drop that flight from the batch (contract guarantees non-null coords downstream).
- Callsign is 8 spaces / empty → normalize to `null`.
- Duplicate `icao24` in one response → keep the one with the newer `time_position`.
- Negative baro altitude (below-sea-level airports) → pass through; formatting handles it.
- `trackDeg` null (some GA aircraft) → flight kept, but excluded from dead reckoning + rendered unrotated (icon at 0°).
- HTTP 429 with `X-Rate-Limit-Retry-After-Seconds` header → respect header over default backoff.
- Response slower than poll interval → `AbortController` cancels; never two in-flight polls.
- Tab hidden (`visibilitychange`) → pause polling; on return, poll immediately.
- Clock skew: use client receive time for `syncedAt`, not API `time` field.

### Rendering (Session B)
- 3–5k planes: single GeoJSON layer, no per-plane React components; verify 60fps with 5k mock flights.
- Selected flight evicted from store mid-view → auto-close selection (store `select(null)`), map keeps position.
- Dead-reckoning clamp: never extrapolate >60s past last fix (planes "freeze" rather than drift into nonsense).
- Overlapping markers at hub airports → selected/hovered plane rendered on top (`symbol-sort-key`).
- Basemap tile failure → app still functional on solid gradient background; log warning.
- WebGL unavailable → full-screen glass error card with browser guidance (checked at init).
- Rapid re-selection while fly-to animating → cancel prior animation.

### UI (Session C)
- Search: no matches → "No flights found" empty state; query cleared on flight eviction.
- Panel open while route/meta fetch pending → skeleton; fetch fails → cached `'unavailable'`, fallback text, no retry spam.
- Route known but airport not in `airports.ts` → show raw ICAO code, no coords → no route line.
- `status: 'stale'` → amber toast + LIVE dot turns amber; `'error'` → red toast with retry countdown.
- Telemetry nulls (no vertical rate etc.) → `'—'` via formatters, never `NaN`/`undefined` on screen.
- Viewport <768px → panel becomes bottom sheet; top bar collapses to icon + count.

### Integration (Session E)
- Identical-file drift between branches (someone edited a frozen file) → plan version wins; diff-check in merge checklist.
- CORS in production build (no Vite proxy) → document need for a proxy in deploy; keep `/opensky` base path so a Netlify redirect rule can replicate the dev proxy.
- First-load rate-limit already exhausted (user refreshed repeatedly) → `'error'` state must render a usable UI, not a blank map.

## Devin Cloud Handoff — Fully Automated (executed by Cascade)

### Prerequisites (user actions, one-time)
1. **GitHub auth**: run `gh auth login` in a terminal (interactive browser flow; `gh` is installed but currently logged out).
2. **Devin API key**: Devin app → Settings → API Keys → create key; provide it as env var `DEVIN_API_KEY` when prompted (never committed or hardcoded).
3. **Devin↔GitHub integration**: ensure the Devin GitHub App is installed on your account (Devin Settings → Integrations → GitHub) so sessions can push branches/PRs to the new repo.

### Step 1 — Cascade creates repo + Session 0 scaffold locally
- `gh repo create flight-tracker --public --clone` into `/Users/davidbean/CascadeProjects/flight-tracker-v2`.
- Scaffold the frozen foundation directly (faster/cheaper than a Devin Session 0): `package.json`, `vite.config.ts` (`/opensky` proxy), `tailwind.config.js` (design tokens), `tsconfig.json` (strict), `index.html`, `src/types.ts` (verbatim contract), `src/styles/index.css` (glass utilities), placeholder `src/App.tsx` + `src/main.tsx`, `PLAN.md` (copy of this plan, so sessions can reference it in-repo).
- Verify `npm install && npm run build` passes, commit, push to `main`.

### Step 2 — Cascade launches Sessions A–D via Devin API
- Four `POST https://api.devin.ai/v1/sessions` calls (Bearer `DEVIN_API_KEY`), one per session, fired back-to-back.
- Each `prompt` contains: repo URL, branch instruction (`session/a-data` etc.), the session's brief, the Contracts section, its Edge Case subsection, the File Ownership Matrix, and "open a PR when your Done-when criteria pass; PLAN.md in the repo is the source of truth."
- Record returned `session_id`s + URLs and report them to the user.

### Step 3 — Monitor + launch Session E
- Cascade polls `GET /v1/sessions/{id}` (or user watches the Devin dashboard) until A–D PRs are open.
- Launch Session E via the API with the integration brief (merge D → A → B → C, delete mocks, wire `App.tsx`, Playwright verification).
- User reviews Session E's final PR and merges; Cascade pulls `main` locally and verifies `npm run dev` in a browser preview.

### Recovery
- If a session stalls or drifts from contracts: message it via `POST /v1/sessions/{id}/messages` with the relevant plan section, or stop and relaunch it.
- Budget: 5 concurrent sessions consume ACUs in parallel; D is cheapest, B likely longest.

## Caveats

- Anonymous OpenSky caps at ~400 credits/day (~1 states call per 10–15s); the 15s poll + backoff stays within limits, and the UI shows "stale" rather than breaking if throttled.
- Route and aircraft-type data are best-effort — OpenSky's route DB doesn't cover all callsigns (esp. GA/private flights); the panel degrades gracefully.
- Bounding box covers CONUS only; AK/HI excluded to keep payloads small (easy follow-up to add).
