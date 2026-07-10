import type { Flight } from '../types';

const EARTH_RADIUS_M = 6_371_008.8;
const MAX_PROJECTION_MS = 60_000;

export type ProjectedPositions = Map<string, [number, number]>;

export interface ProjectedPositionsRef {
  current: ProjectedPositions;
}

export function project(flight: Flight, nowMs: number): [number, number] {
  const { lat, lon, onGround, syncedAt, trackDeg, velocityMs } = flight;

  if (
    onGround ||
    velocityMs === null ||
    trackDeg === null ||
    velocityMs <= 0 ||
    !Number.isFinite(velocityMs) ||
    !Number.isFinite(trackDeg)
  ) {
    return [lon, lat];
  }

  const elapsedMs = Math.min(
    MAX_PROJECTION_MS,
    Math.max(0, nowMs - syncedAt),
  );
  if (elapsedMs === 0) {
    return [lon, lat];
  }

  const angularDistance =
    (velocityMs * (elapsedMs / 1_000)) / EARTH_RADIUS_M;
  const bearing = (trackDeg * Math.PI) / 180;
  const latitude = (lat * Math.PI) / 180;
  const longitude = (lon * Math.PI) / 180;

  const projectedLatitude = Math.asin(
    Math.sin(latitude) * Math.cos(angularDistance) +
      Math.cos(latitude) *
        Math.sin(angularDistance) *
        Math.cos(bearing),
  );
  const projectedLongitude =
    longitude +
    Math.atan2(
      Math.sin(bearing) *
        Math.sin(angularDistance) *
        Math.cos(latitude),
      Math.cos(angularDistance) -
        Math.sin(latitude) * Math.sin(projectedLatitude),
    );

  const projectedLon =
    ((((projectedLongitude * 180) / Math.PI + 180) % 360) + 360) % 360 -
    180;
  const projectedLat = (projectedLatitude * 180) / Math.PI;

  return [projectedLon, projectedLat];
}

export function updateProjectedPositions(
  flights: Iterable<Flight>,
  nowMs: number,
  positions: ProjectedPositions,
): void {
  const activeIcao24 = new Set<string>();

  for (const flight of flights) {
    activeIcao24.add(flight.icao24);
    positions.set(flight.icao24, project(flight, nowMs));
  }

  for (const icao24 of positions.keys()) {
    if (!activeIcao24.has(icao24)) {
      positions.delete(icao24);
    }
  }
}

export function startDeadReckoningLoop(
  getFlights: () => Iterable<Flight>,
  positionsRef: ProjectedPositionsRef,
  onFrame: (nowMs: number) => void,
): () => void {
  let animationFrame = 0;
  let running = true;

  const frame = (nowMs: number): void => {
    if (!running) {
      return;
    }

    updateProjectedPositions(getFlights(), Date.now(), positionsRef.current);
    onFrame(nowMs);
    animationFrame = requestAnimationFrame(frame);
  };

  animationFrame = requestAnimationFrame(frame);

  return () => {
    running = false;
    cancelAnimationFrame(animationFrame);
  };
}
