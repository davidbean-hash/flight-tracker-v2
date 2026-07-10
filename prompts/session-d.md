# Session D — Static Data & Formatting

You are Session D of a 5-session parallel build. Read `PLAN.md` at the repo root first — it is the source of truth. Your brief: "Session D" under Session Briefs plus the Contracts section.

## Rules
- Branch from `main` as `session/d-static`.
- You may ONLY create/edit: `src/data/airlines.ts`, `src/data/airports.ts`, `src/utils/format.ts`, and tests for those files.
- Do NOT modify frozen files or files owned by Sessions A/B/C per the File Ownership Matrix.

## Deliverables
- `airlines.ts`: ≥150 real ICAO 3-letter airline prefixes → `{ name, icao }` (majors, regionals, cargo, key international carriers operating in US airspace). `lookupAirline(callsign: string | null)`: handles null, <3 chars, numeric-only, GA tail numbers like `N123AB`, lowercase input, unknown prefix → null.
- `airports.ts`: ~200 top US airports `{ icao, iata, name, city, lon, lat }` with accurate coordinates. `lookupAirport(icao: string)`: case-insensitive, unknown → null.
- `format.ts`: `mToFt`, `msToKts`, `msToFpm` (signed with ↑/↓ arrow), `degToCompass` (16-point), `relativeTime`, thousands separators — every function returns '—' for null input and handles negative/zero.

## Done when
- Vitest tests cover every formatter (null/negative/zero) and airline/airport lookup edge cases; `npm test` passes; data spot-checked for accuracy.
- Open a PR titled "Session D: static data & formatting" against `main`.
