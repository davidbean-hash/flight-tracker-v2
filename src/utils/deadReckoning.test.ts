import { describe, expect, it } from 'vitest';
import type { Flight } from '../types';
import { project } from './deadReckoning';

const syncedAt = 1_700_000_000_000;

function makeFlight(overrides: Partial<Flight> = {}): Flight {
  return {
    icao24: 'abc123',
    callsign: 'SKY123',
    originCountry: 'United States',
    lon: 0,
    lat: 0,
    baroAltitudeM: 8_000,
    velocityMs: 100,
    trackDeg: 0,
    verticalRateMs: 0,
    onGround: false,
    syncedAt,
    missedPolls: 0,
    ...overrides,
  };
}

describe('project', () => {
  it.each([
    [0, 0, 0.000899],
    [90, 0.000899, 0],
    [180, 0, -0.000899],
    [270, -0.000899, 0],
  ])(
    'projects a 100 m step at heading %i',
    (trackDeg, expectedLon, expectedLat) => {
      const [lon, lat] = project(
        makeFlight({ trackDeg }),
        syncedAt + 1_000,
      );

      expect(lon).toBeCloseTo(expectedLon, 6);
      expect(lat).toBeCloseTo(expectedLat, 6);
    },
  );

  it('does not project null velocity, null track, or ground flights', () => {
    const original: [number, number] = [-73.7, 40.6];

    expect(
      project(
        makeFlight({ lon: original[0], lat: original[1], velocityMs: null }),
        syncedAt + 30_000,
      ),
    ).toEqual(original);
    expect(
      project(
        makeFlight({ lon: original[0], lat: original[1], trackDeg: null }),
        syncedAt + 30_000,
      ),
    ).toEqual(original);
    expect(
      project(
        makeFlight({ lon: original[0], lat: original[1], onGround: true }),
        syncedAt + 30_000,
      ),
    ).toEqual(original);
  });

  it('clamps extrapolation at 60 seconds', () => {
    const flight = makeFlight({ trackDeg: 90, velocityMs: 240 });

    expect(project(flight, syncedAt + 300_000)).toEqual(
      project(flight, syncedAt + 60_000),
    );
  });

  it('does not project backward when the client clock precedes the fix', () => {
    const flight = makeFlight({ lon: -122.3, lat: 47.4 });

    expect(project(flight, syncedAt - 1_000)).toEqual([-122.3, 47.4]);
  });
});
