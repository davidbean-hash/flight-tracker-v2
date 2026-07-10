import { create } from 'zustand';
import type {
  AircraftMeta,
  AltitudeBand,
  Flight,
  FlightStoreState,
  Route,
  SyncStatus,
} from '../../types';

const syncedAt = Date.now();

export const mockFlights: Flight[] = Array.from({ length: 50 }, (_, index) => {
  const onGround = index % 13 === 0;

  return {
    icao24: `b${(100_000 + index).toString(16)}`,
    callsign: index % 17 === 0 ? null : `SKY${100 + index}`,
    originCountry: index % 5 === 0 ? 'Canada' : 'United States',
    lon: -124 + ((index * 13) % 57),
    lat: 25 + ((index * 7) % 24),
    baroAltitudeM: onGround ? 30 : 900 + ((index * 1_370) % 11_000),
    velocityMs: index % 11 === 0 ? null : 95 + ((index * 17) % 165),
    trackDeg: index % 9 === 0 ? null : (index * 47) % 360,
    verticalRateMs: index % 8 === 0 ? null : ((index % 7) - 3) * 1.2,
    onGround,
    syncedAt,
    missedPolls: index % 19 === 0 ? 1 : 0,
  };
});

const mockRoutes = new Map<string, Route | 'unavailable'>(
  mockFlights.flatMap((flight, index) =>
    flight.callsign === null
      ? []
      : [
          [
            flight.callsign,
            index % 10 === 0
              ? 'unavailable'
              : {
                  originIcao: 'KSEA',
                  destIcao: 'KJFK',
                  originName: 'Seattle-Tacoma International Airport',
                  destName: 'John F. Kennedy International Airport',
                  originCity: 'Seattle',
                  destCity: 'New York',
                  originCoords: [-122.3088, 47.4502],
                  destCoords: [-73.7781, 40.6413],
                },
          ],
        ],
  ),
);

export const useFlightStore = create<FlightStoreState>((set) => ({
  flights: new Map(mockFlights.map((flight) => [flight.icao24, flight])),
  status: 'live',
  lastSyncAt: syncedAt,
  nextSyncAt: syncedAt + 15_000,
  selectedIcao24: null,
  searchQuery: '',
  altitudeFilter: null,
  metadataCache: new Map<string, AircraftMeta | 'unavailable'>(),
  routeCache: mockRoutes,
  applySync: (flights: Flight[], at: number) =>
    set((state) => {
      const incoming = new Map(flights.map((flight) => [flight.icao24, flight]));
      const nextFlights = new Map<string, Flight>();

      for (const [icao24, flight] of state.flights) {
        const replacement = incoming.get(icao24);
        if (replacement !== undefined) {
          nextFlights.set(icao24, {
            ...replacement,
            missedPolls: 0,
            syncedAt: at,
          });
          incoming.delete(icao24);
        } else if (flight.missedPolls + 1 < 2) {
          nextFlights.set(icao24, {
            ...flight,
            missedPolls: flight.missedPolls + 1,
          });
        }
      }

      for (const [icao24, flight] of incoming) {
        nextFlights.set(icao24, {
          ...flight,
          missedPolls: 0,
          syncedAt: at,
        });
      }

      return {
        flights: nextFlights,
        lastSyncAt: at,
        nextSyncAt: at + 15_000,
      };
    }),
  setStatus: (status: SyncStatus) => set({ status }),
  select: (selectedIcao24: string | null) => set({ selectedIcao24 }),
  setSearch: (searchQuery: string) => set({ searchQuery }),
  setAltitudeFilter: (altitudeFilter: AltitudeBand | null) =>
    set({ altitudeFilter }),
  cacheMeta: (icao24: string, metadata: AircraftMeta | 'unavailable') =>
    set((state) => ({
      metadataCache: new Map(state.metadataCache).set(icao24, metadata),
    })),
  cacheRoute: (callsign: string, route: Route | 'unavailable') =>
    set((state) => ({
      routeCache: new Map(state.routeCache).set(callsign, route),
    })),
}));
