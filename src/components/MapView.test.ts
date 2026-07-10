import { describe, expect, it } from 'vitest';
import type { Flight } from '../types';
import {
  altitudeBandForFlight,
  buildFlightFeatureCollection,
} from './MapView';

const nowMs = 1_700_000_000_000;

function makeFlight(
  icao24: string,
  overrides: Partial<Flight> = {},
): Flight {
  return {
    icao24,
    callsign: icao24.toUpperCase(),
    originCountry: 'United States',
    lon: -100,
    lat: 40,
    baroAltitudeM: 1_000,
    velocityMs: 200,
    trackDeg: 90,
    verticalRateMs: 0,
    onGround: false,
    syncedAt: nowMs,
    missedPolls: 0,
    ...overrides,
  };
}

describe('altitudeBandForFlight', () => {
  it('classifies ground, low, mid, and high flights', () => {
    expect(altitudeBandForFlight(makeFlight('ground', { onGround: true })))
      .toBe('ground');
    expect(
      altitudeBandForFlight(makeFlight('low', { baroAltitudeM: 2_999 })),
    ).toBe('low');
    expect(
      altitudeBandForFlight(makeFlight('mid', { baroAltitudeM: 9_000 })),
    ).toBe('mid');
    expect(
      altitudeBandForFlight(makeFlight('high', { baroAltitudeM: 9_001 })),
    ).toBe('high');
  });
});

describe('buildFlightFeatureCollection', () => {
  it('builds one colored, rotated point feature per flight', () => {
    const flights = [
      makeFlight('ground', {
        onGround: true,
        trackDeg: null,
        baroAltitudeM: 20,
      }),
      makeFlight('low', { baroAltitudeM: 2_000, trackDeg: 45 }),
      makeFlight('mid', { baroAltitudeM: 7_000, trackDeg: 180 }),
      makeFlight('high', { baroAltitudeM: 10_000, trackDeg: 270 }),
    ];

    const collection = buildFlightFeatureCollection(
      flights,
      nowMs,
      'high',
      'mid',
    );

    expect(collection.features).toHaveLength(4);
    expect(collection.features.map((feature) => feature.properties.color))
      .toEqual(['#FBBF24', '#F472B6', '#A78BFA', '#22D3EE']);
    expect(collection.features.map((feature) => feature.properties.rotation))
      .toEqual([0, 45, 180, 270]);
    expect(collection.features.map((feature) => feature.properties.sortKey))
      .toEqual([1, 1, 2, 3]);
  });

  it('uses projected positions and altitude filtering', () => {
    const flights = [
      makeFlight('low', { baroAltitudeM: 1_000 }),
      makeFlight('high', { baroAltitudeM: 12_000 }),
    ];
    const projected = new Map<string, [number, number]>([
      ['high', [-73.8, 40.7]],
    ]);

    const collection = buildFlightFeatureCollection(
      flights,
      nowMs,
      null,
      null,
      'high',
      projected,
    );

    expect(collection.features).toHaveLength(1);
    expect(collection.features[0].id).toBe('high');
    expect(collection.features[0].geometry.coordinates).toEqual([
      -73.8,
      40.7,
    ]);
  });

  it('builds a single feature collection for 5,000 flights', () => {
    const flights = Array.from({ length: 5_000 }, (_, index) =>
      makeFlight(index.toString(16), {
        lon: -125 + (index % 580) / 10,
        lat: 24.5 + (index % 250) / 10,
      }),
    );

    const collection = buildFlightFeatureCollection(
      flights,
      nowMs,
      null,
    );

    expect(collection.type).toBe('FeatureCollection');
    expect(collection.features).toHaveLength(5_000);
  });
});
