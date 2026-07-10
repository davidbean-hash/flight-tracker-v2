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
