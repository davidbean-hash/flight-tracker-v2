import { useEffect, useRef, useState } from 'react';
import maplibregl, {
  type GeoJSONSource,
  type Map as MapLibreMap,
  type StyleSpecification,
} from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import type {
  AltitudeBand,
  Flight,
  Route,
} from '../types';
import {
  project,
  startDeadReckoningLoop,
  type ProjectedPositions,
} from '../utils/deadReckoning';
import { useFlightStore } from './__mocks__/flightStore';
import AltitudeLegend from './AltitudeLegend';

const PLANE_SOURCE_ID = 'active-flights';
const PLANE_LAYER_ID = 'active-flight-symbols';
const SELECTED_GLOW_LAYER_ID = 'selected-flight-glow';
const ROUTE_SOURCE_ID = 'selected-route';
const ROUTE_LAYER_ID = 'selected-route-line';
const TINT_SOURCE_ID = 'gradient-tint';
const PLANE_IMAGE_ID = 'skypulse-plane';

const ALTITUDE_COLORS: Record<AltitudeBand, string> = {
  ground: '#FBBF24',
  low: '#F472B6',
  mid: '#A78BFA',
  high: '#22D3EE',
};

const EMPTY_FEATURE_COLLECTION: GeoJSON.FeatureCollection = {
  type: 'FeatureCollection',
  features: [],
};

const BASEMAP_STYLE: StyleSpecification = {
  version: 8,
  sources: {
    cartoDark: {
      type: 'raster',
      tiles: [
        'https://a.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}@2x.png',
        'https://b.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}@2x.png',
        'https://c.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}@2x.png',
      ],
      tileSize: 256,
      attribution:
        '&copy; OpenStreetMap contributors &copy; CARTO',
    },
  },
  layers: [
    {
      id: 'solid-gradient-fallback',
      type: 'background',
      paint: { 'background-color': '#0B1026' },
    },
    {
      id: 'carto-dark-matter',
      type: 'raster',
      source: 'cartoDark',
      paint: {
        'raster-opacity': 0.82,
        'raster-saturation': -0.35,
      },
    },
  ],
};

export interface PlaneFeatureProperties {
  icao24: string;
  callsign: string;
  altitudeM: number | null;
  speedMs: number | null;
  rotation: number;
  color: string;
  altitudeBand: AltitudeBand;
  selected: boolean;
  sortKey: number;
}

export function altitudeBandForFlight(flight: Flight): AltitudeBand {
  if (flight.onGround) {
    return 'ground';
  }
  if (flight.baroAltitudeM === null || flight.baroAltitudeM < 3_000) {
    return 'low';
  }
  if (flight.baroAltitudeM <= 9_000) {
    return 'mid';
  }
  return 'high';
}

export function buildFlightFeatureCollection(
  flights: Iterable<Flight>,
  nowMs: number,
  selectedIcao24: string | null,
  hoveredIcao24: string | null = null,
  altitudeFilter: AltitudeBand | null = null,
  projectedPositions?: ReadonlyMap<string, [number, number]>,
): GeoJSON.FeatureCollection<GeoJSON.Point, PlaneFeatureProperties> {
  const features: Array<
    GeoJSON.Feature<GeoJSON.Point, PlaneFeatureProperties>
  > = [];

  for (const flight of flights) {
    const altitudeBand = altitudeBandForFlight(flight);
    if (altitudeFilter !== null && altitudeBand !== altitudeFilter) {
      continue;
    }

    const selected = flight.icao24 === selectedIcao24;
    const hovered = flight.icao24 === hoveredIcao24;
    const coordinates =
      projectedPositions?.get(flight.icao24) ?? project(flight, nowMs);

    features.push({
      type: 'Feature',
      id: flight.icao24,
      geometry: {
        type: 'Point',
        coordinates,
      },
      properties: {
        icao24: flight.icao24,
        callsign: flight.callsign ?? flight.icao24.toUpperCase(),
        altitudeM: flight.baroAltitudeM,
        speedMs: flight.velocityMs,
        rotation: flight.trackDeg ?? 0,
        color: ALTITUDE_COLORS[altitudeBand],
        altitudeBand,
        selected,
        sortKey: selected ? 3 : hovered ? 2 : 1,
      },
    });
  }

  return {
    type: 'FeatureCollection',
    features,
  };
}

function createPlaneImage(): ImageData | null {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const context = canvas.getContext('2d');
  if (context === null) {
    return null;
  }

  context.clearRect(0, 0, 64, 64);
  context.fillStyle = '#ffffff';
  context.beginPath();
  context.moveTo(32, 2);
  context.lineTo(39, 24);
  context.lineTo(59, 32);
  context.lineTo(59, 39);
  context.lineTo(38, 36);
  context.lineTo(37, 52);
  context.lineTo(47, 58);
  context.lineTo(47, 62);
  context.lineTo(32, 58);
  context.lineTo(17, 62);
  context.lineTo(17, 58);
  context.lineTo(27, 52);
  context.lineTo(26, 36);
  context.lineTo(5, 39);
  context.lineTo(5, 32);
  context.lineTo(25, 24);
  context.closePath();
  context.fill();

  return context.getImageData(0, 0, 64, 64);
}

function createTooltipContent(
  properties: PlaneFeatureProperties,
): HTMLDivElement {
  const container = document.createElement('div');
  container.className =
    'min-w-36 rounded-xl border border-white/10 bg-[#11152e]/90 px-3 py-2 text-white shadow-glass backdrop-blur-xl';

  const callsign = document.createElement('p');
  callsign.className = 'font-mono text-xs font-semibold text-cyan-300';
  callsign.textContent = properties.callsign;

  const telemetry = document.createElement('p');
  telemetry.className = 'mt-1 font-mono text-[11px] text-white/70';
  const altitude =
    properties.altitudeM === null
      ? '—'
      : `${Math.round(properties.altitudeM).toLocaleString()} m`;
  const speed =
    properties.speedMs === null
      ? '—'
      : `${Math.round(properties.speedMs)} m/s`;
  telemetry.textContent = `${altitude} · ${speed}`;

  container.append(callsign, telemetry);
  return container;
}

function addMapLayers(map: MapLibreMap): void {
  map.addSource(TINT_SOURCE_ID, {
    type: 'geojson',
    data: {
      type: 'Feature',
      properties: {},
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [-180, -85],
            [180, -85],
            [180, 85],
            [-180, 85],
            [-180, -85],
          ],
        ],
      },
    },
  });
  map.addLayer({
    id: TINT_SOURCE_ID,
    type: 'fill',
    source: TINT_SOURCE_ID,
    paint: {
      'fill-color': '#2D1B4E',
      'fill-opacity': 0.2,
    },
  });

  map.addSource(ROUTE_SOURCE_ID, {
    type: 'geojson',
    data: EMPTY_FEATURE_COLLECTION,
    lineMetrics: true,
  });
  map.addLayer({
    id: ROUTE_LAYER_ID,
    type: 'line',
    source: ROUTE_SOURCE_ID,
    layout: {
      'line-cap': 'round',
      'line-join': 'round',
    },
    paint: {
      'line-width': 2.5,
      'line-opacity': 0.85,
      'line-dasharray': [2, 2],
      'line-gradient': [
        'interpolate',
        ['linear'],
        ['line-progress'],
        0,
        '#22D3EE',
        1,
        '#F472B6',
      ],
    },
  });

  map.addSource(PLANE_SOURCE_ID, {
    type: 'geojson',
    data: EMPTY_FEATURE_COLLECTION,
  });
  map.addLayer({
    id: SELECTED_GLOW_LAYER_ID,
    type: 'circle',
    source: PLANE_SOURCE_ID,
    filter: ['==', ['get', 'selected'], true],
    paint: {
      'circle-radius': 16,
      'circle-color': '#22D3EE',
      'circle-opacity': 0.35,
      'circle-blur': 0.75,
    },
  });
  map.addLayer({
    id: PLANE_LAYER_ID,
    type: 'symbol',
    source: PLANE_SOURCE_ID,
    layout: {
      'icon-image': PLANE_IMAGE_ID,
      'icon-size': [
        'interpolate',
        ['linear'],
        ['zoom'],
        3,
        0.18,
        8,
        0.34,
      ],
      'icon-rotate': ['get', 'rotation'],
      'icon-rotation-alignment': 'map',
      'icon-pitch-alignment': 'map',
      'icon-allow-overlap': true,
      'icon-ignore-placement': true,
      'symbol-sort-key': ['get', 'sortKey'],
    },
    paint: {
      'icon-color': ['get', 'color'],
      'icon-opacity': 0.96,
      'icon-halo-color': 'rgba(255,255,255,0.35)',
      'icon-halo-width': 0.6,
    },
  });
}

function routeFeatureCollection(
  route: Route | 'unavailable' | undefined,
): GeoJSON.FeatureCollection<GeoJSON.LineString> {
  if (
    route === undefined ||
    route === 'unavailable' ||
    route.originCoords === null ||
    route.destCoords === null
  ) {
    return { type: 'FeatureCollection', features: [] };
  }

  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: {},
        geometry: {
          type: 'LineString',
          coordinates: greatCircleCoordinates(
            route.originCoords,
            route.destCoords,
          ),
        },
      },
    ],
  };
}

function greatCircleCoordinates(
  start: [number, number],
  end: [number, number],
): Array<[number, number]> {
  const toCartesian = ([lon, lat]: [number, number]) => {
    const longitude = (lon * Math.PI) / 180;
    const latitude = (lat * Math.PI) / 180;
    return [
      Math.cos(latitude) * Math.cos(longitude),
      Math.cos(latitude) * Math.sin(longitude),
      Math.sin(latitude),
    ] as const;
  };
  const startVector = toCartesian(start);
  const endVector = toCartesian(end);
  const dot = Math.min(
    1,
    Math.max(
      -1,
      startVector[0] * endVector[0] +
        startVector[1] * endVector[1] +
        startVector[2] * endVector[2],
    ),
  );
  const angle = Math.acos(dot);

  if (angle < 1e-8) {
    return [start, end];
  }

  const sinAngle = Math.sin(angle);
  return Array.from({ length: 65 }, (_, index) => {
    const ratio = index / 64;
    const startWeight = Math.sin((1 - ratio) * angle) / sinAngle;
    const endWeight = Math.sin(ratio * angle) / sinAngle;
    const x =
      startWeight * startVector[0] + endWeight * endVector[0];
    const y =
      startWeight * startVector[1] + endWeight * endVector[1];
    const z =
      startWeight * startVector[2] + endWeight * endVector[2];

    return [
      (Math.atan2(y, x) * 180) / Math.PI,
      (Math.atan2(z, Math.hypot(x, y)) * 180) / Math.PI,
    ];
  });
}

export function isWebGLAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      canvas.getContext('webgl2') ?? canvas.getContext('webgl'),
    );
  } catch {
    return false;
  }
}

export default function MapView() {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const positionsRef = useRef<ProjectedPositions>(new Map());
  const hoveredIcao24Ref = useRef<string | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);
  const selectedIcao24 = useFlightStore(
    (state) => state.selectedIcao24,
  );
  const selectedFlight = useFlightStore((state) =>
    selectedIcao24 === null
      ? undefined
      : state.flights.get(selectedIcao24),
  );
  const altitudeFilter = useFlightStore(
    (state) => state.altitudeFilter,
  );
  const selectedRoute = useFlightStore((state) => {
    if (selectedIcao24 === null) {
      return undefined;
    }
    const flight = state.flights.get(selectedIcao24);
    if (flight?.callsign === null || flight?.callsign === undefined) {
      return undefined;
    }
    return state.routeCache.get(flight.callsign);
  });

  useEffect(() => {
    if (containerRef.current === null || !isWebGLAvailable()) {
      setMapError(
        'WebGL is unavailable. Enable hardware acceleration or use a WebGL-capable browser.',
      );
      return;
    }

    let stopProjectionLoop: (() => void) | undefined;
    let warnedAboutTiles = false;
    const popup = new maplibregl.Popup({
      closeButton: false,
      closeOnClick: false,
      offset: 14,
    });

    try {
      const map = new maplibregl.Map({
        container: containerRef.current,
        style: BASEMAP_STYLE,
        center: [-98.5, 38.5],
        zoom: 3.25,
        minZoom: 2,
        maxZoom: 12,
        attributionControl: false,
      });
      mapRef.current = map;
      map.addControl(
        new maplibregl.AttributionControl({ compact: true }),
        'bottom-right',
      );
      map.addControl(
        new maplibregl.NavigationControl({ showCompass: false }),
        'bottom-right',
      );

      map.on('error', (event) => {
        if (!warnedAboutTiles) {
          warnedAboutTiles = true;
          console.warn(
            'CARTO basemap failed; continuing on the gradient background.',
            event.error,
          );
        }
      });

      map.once('load', () => {
        const planeImage = createPlaneImage();
        if (planeImage === null) {
          setMapError('The aircraft marker renderer could not be initialized.');
          return;
        }

        map.addImage(PLANE_IMAGE_ID, planeImage, {
          sdf: true,
          pixelRatio: 2,
        });
        addMapLayers(map);
        setMapReady(true);

        stopProjectionLoop = startDeadReckoningLoop(
          () => useFlightStore.getState().flights.values(),
          positionsRef,
          (animationTime) => {
            const state = useFlightStore.getState();
            if (
              state.selectedIcao24 !== null &&
              !state.flights.has(state.selectedIcao24)
            ) {
              state.select(null);
            }

            const source = map.getSource(PLANE_SOURCE_ID) as
              | GeoJSONSource
              | undefined;
            source?.setData(
              buildFlightFeatureCollection(
                state.flights.values(),
                Date.now(),
                state.selectedIcao24,
                hoveredIcao24Ref.current,
                state.altitudeFilter,
                positionsRef.current,
              ),
            );

            const pulse = (Math.sin(animationTime / 260) + 1) / 2;
            map.setPaintProperty(
              SELECTED_GLOW_LAYER_ID,
              'circle-radius',
              13 + pulse * 7,
            );
            map.setPaintProperty(
              SELECTED_GLOW_LAYER_ID,
              'circle-opacity',
              0.2 + pulse * 0.25,
            );
            map.setPaintProperty(
              ROUTE_LAYER_ID,
              'line-opacity',
              0.58 + pulse * 0.3,
            );
          },
        );
      });

      const showTooltip = (
        event: maplibregl.MapMouseEvent & {
          features?: maplibregl.MapGeoJSONFeature[];
        },
      ): void => {
        const feature = event.features?.[0];
        if (feature === undefined || feature.properties === null) {
          return;
        }

        const properties = feature.properties as PlaneFeatureProperties;
        hoveredIcao24Ref.current = properties.icao24;
        popup
          .setLngLat(event.lngLat)
          .setDOMContent(createTooltipContent(properties))
          .addTo(map);

        const popupElement = popup.getElement();
        const popupContent = popupElement?.querySelector(
          '.maplibregl-popup-content',
        );
        if (popupContent instanceof HTMLElement) {
          popupContent.style.background = 'transparent';
          popupContent.style.padding = '0';
          popupContent.style.boxShadow = 'none';
        }
        const popupTip = popupElement?.querySelector(
          '.maplibregl-popup-tip',
        );
        if (popupTip instanceof HTMLElement) {
          popupTip.style.display = 'none';
        }
      };

      map.on('mouseenter', PLANE_LAYER_ID, (event) => {
        map.getCanvas().style.cursor = 'pointer';
        showTooltip(event);
      });
      map.on('mousemove', PLANE_LAYER_ID, showTooltip);
      map.on('mouseleave', PLANE_LAYER_ID, () => {
        map.getCanvas().style.cursor = '';
        hoveredIcao24Ref.current = null;
        popup.remove();
      });
      map.on('click', PLANE_LAYER_ID, (event) => {
        const icao24 = event.features?.[0]?.properties?.icao24;
        if (typeof icao24 === 'string') {
          useFlightStore.getState().select(icao24);
        }
      });
    } catch (error) {
      setMapError(
        error instanceof Error
          ? error.message
          : 'The map renderer could not be initialized.',
      );
    }

    return () => {
      stopProjectionLoop?.();
      popup.remove();
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (selectedIcao24 !== null && selectedFlight === undefined) {
      useFlightStore.getState().select(null);
    }
  }, [selectedFlight, selectedIcao24]);

  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || map === null || selectedFlight === undefined) {
      return;
    }

    map.stop();
    const coordinates =
      positionsRef.current.get(selectedFlight.icao24) ?? [
        selectedFlight.lon,
        selectedFlight.lat,
      ];
    map.flyTo({
      center: coordinates,
      zoom: Math.max(map.getZoom(), 7),
      duration: 1_100,
      essential: true,
    });
  }, [mapReady, selectedFlight]);

  useEffect(() => {
    if (!mapReady) {
      return;
    }

    const source = mapRef.current?.getSource(ROUTE_SOURCE_ID) as
      | GeoJSONSource
      | undefined;
    source?.setData(routeFeatureCollection(selectedRoute));
  }, [mapReady, selectedRoute]);

  useEffect(() => {
    if (!mapReady) {
      return;
    }

    const state = useFlightStore.getState();
    const source = mapRef.current?.getSource(PLANE_SOURCE_ID) as
      | GeoJSONSource
      | undefined;
    source?.setData(
      buildFlightFeatureCollection(
        state.flights.values(),
        Date.now(),
        state.selectedIcao24,
        hoveredIcao24Ref.current,
        altitudeFilter,
        positionsRef.current,
      ),
    );
  }, [altitudeFilter, mapReady]);

  return (
    <section
      aria-label="Live flight map"
      className="relative h-full min-h-[420px] w-full overflow-hidden bg-[linear-gradient(160deg,#0B1026_0%,#1B1240_50%,#2D1B4E_100%)]"
    >
      <div className="absolute inset-0" ref={containerRef} />
      {mapError === null ? (
        <AltitudeLegend />
      ) : (
        <div className="absolute inset-0 z-20 flex items-center justify-center p-6">
          <div
            className="glass max-w-md px-8 py-7 text-center"
            role="alert"
          >
            <p className="text-lg font-semibold text-white">
              Map unavailable
            </p>
            <p className="mt-2 text-sm leading-6 text-white/65">
              {mapError}
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
