import { useEffect, useRef } from "react";
import type mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";

export interface RhythmMapEntry {
  id: string;
  name: string;
  country: string;
  latitude: number;
  longitude: number;
}

interface RhythmMapProps {
  accessToken: string | null;
  styleUrl: string;
  entries: RhythmMapEntry[];
  routeCoordinates: [number, number][] | null;
  activeEntryId: string | null;
  onSelectEntry: (id: string) => void;
}

function buildPlacesGeoJson(
  entries: RhythmMapEntry[],
  activeEntryId: string | null
) {
  return {
    type: "FeatureCollection" as const,
    features: entries.map((entry) => ({
      type: "Feature" as const,
      properties: {
        id: entry.id,
        name: entry.name,
        country: entry.country,
        isActive: entry.id === activeEntryId,
      },
      geometry: {
        type: "Point" as const,
        coordinates: [entry.longitude, entry.latitude],
      },
    })),
  };
}

function buildRouteGeoJson(routeCoordinates: [number, number][] | null) {
  if (!routeCoordinates || routeCoordinates.length < 2) {
    return { type: "FeatureCollection" as const, features: [] };
  }

  return {
    type: "FeatureCollection" as const,
    features: [
      {
        type: "Feature" as const,
        properties: {},
        geometry: {
          type: "LineString" as const,
          coordinates: routeCoordinates,
        },
      },
    ],
  };
}

export function RhythmMap({
  accessToken,
  styleUrl,
  entries,
  routeCoordinates,
  activeEntryId,
  onSelectEntry,
}: RhythmMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const loadedRef = useRef(false);
  const onSelectRef = useRef(onSelectEntry);
  onSelectRef.current = onSelectEntry;

  const latestDataRef = useRef({ entries, routeCoordinates, activeEntryId });
  latestDataRef.current = { entries, routeCoordinates, activeEntryId };

  // Initialize Mapbox map on client
  useEffect(() => {
    if (!accessToken || !containerRef.current) return;

    let cancelled = false;
    let mapInstance: mapboxgl.Map | null = null;

    import("mapbox-gl").then((mod) => {
      if (cancelled || !containerRef.current) return;

      const mb = mod.default;
      mb.accessToken = accessToken;

      const first = latestDataRef.current.entries[0];
      const initialCenter: [number, number] = first
        ? [first.longitude, first.latitude]
        : [-20, 5];

      mapInstance = new mb.Map({
        container: containerRef.current,
        style: styleUrl,
        center: initialCenter,
        zoom: 2.2,
      });

      mapRef.current = mapInstance;

      mapInstance.addControl(new mb.NavigationControl(), "top-right");

      mapInstance.on("load", () => {
        if (cancelled || !mapInstance) return;
        loadedRef.current = true;

        const {
          entries: currentEntries,
          routeCoordinates: currentRoute,
          activeEntryId: currentActive,
        } = latestDataRef.current;

        mapInstance.addSource("routes", {
          type: "geojson",
          data: buildRouteGeoJson(currentRoute),
        });

        mapInstance.addLayer({
          id: "routes-line",
          type: "line",
          source: "routes",
          layout: {
            "line-cap": "round",
            "line-join": "round",
          },
          paint: {
            "line-color": "#ef4444",
            "line-width": 2.5,
            "line-opacity": 0.85,
            "line-dasharray": [2, 2],
          },
        });

        mapInstance.addSource("places", {
          type: "geojson",
          data: buildPlacesGeoJson(currentEntries, currentActive),
        });

        mapInstance.addLayer({
          id: "places-circle",
          type: "circle",
          source: "places",
          paint: {
            "circle-radius": ["case", ["get", "isActive"], 10, 6.5],
            "circle-color": ["case", ["get", "isActive"], "#ffffff", "#cc2c11"],
            "circle-stroke-width": ["case", ["get", "isActive"], 3, 2],
            "circle-stroke-color": [
              "case",
              ["get", "isActive"],
              "#ef4444",
              "#ffffff",
            ],
          },
        });

        mapInstance.addLayer({
          id: "places-label",
          type: "symbol",
          source: "places",
          layout: {
            "text-field": ["get", "name"],
            "text-font": ["Open Sans Semibold", "Arial Unicode MS Bold"],
            "text-offset": [0, 1.3],
            "text-anchor": "top",
            "text-size": 11,
          },
          paint: {
            "text-color": "#f4f4f5",
            "text-halo-color": "#09090b",
            "text-halo-width": 1.5,
          },
        });

        mapInstance.on("click", "places-circle", (e) => {
          const feature = e.features?.[0] as
            | { properties?: { id?: unknown } }
            | undefined;
          const id = feature?.properties?.id;
          if (typeof id === "string") {
            onSelectRef.current(id);
          }
        });

        mapInstance.on("mouseenter", "places-circle", () => {
          if (mapInstance) mapInstance.getCanvas().style.cursor = "pointer";
        });

        mapInstance.on("mouseleave", "places-circle", () => {
          if (mapInstance) mapInstance.getCanvas().style.cursor = "";
        });
      });
    });

    return () => {
      cancelled = true;
      loadedRef.current = false;
      mapRef.current = null;
      if (mapInstance) {
        mapInstance.remove();
      }
    };
  }, [accessToken, styleUrl]);

  // Sync GeoJSON sources when entries, route, or active selection change
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loadedRef.current) return;

    const placesSource = map.getSource("places") as
      | mapboxgl.GeoJSONSource
      | undefined;
    if (placesSource) {
      placesSource.setData(buildPlacesGeoJson(entries, activeEntryId));
    }

    const routesSource = map.getSource("routes") as
      | mapboxgl.GeoJSONSource
      | undefined;
    if (routesSource) {
      routesSource.setData(buildRouteGeoJson(routeCoordinates));
    }
  }, [entries, routeCoordinates, activeEntryId]);

  // Fly to active entry
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loadedRef.current || !activeEntryId) return;

    const active = entries.find((e) => e.id === activeEntryId);
    if (!active) return;

    map.flyTo({
      center: [active.longitude, active.latitude],
      zoom: Math.max(map.getZoom(), 3.8),
      duration: 900,
    });
  }, [activeEntryId, entries]);

  if (!accessToken) {
    const active = entries.find((e) => e.id === activeEntryId);
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-zinc-950 p-8 text-center">
        <div className="max-w-md rounded-xl border border-zinc-800 bg-zinc-900 p-6">
          <h2 className="text-lg font-semibold text-white">
            Token do Mapbox não configurado
          </h2>
          <p className="mt-2 text-sm text-zinc-400">
            Defina a variável{" "}
            <code className="rounded bg-zinc-800 px-1.5 py-0.5 text-red-400">
              MAPBOX_ACCESS_TOKEN
            </code>{" "}
            no seu <code className="rounded bg-zinc-800 px-1.5 py-0.5">.env</code>{" "}
            para carregar o mapa interativo.
          </p>
          {active && (
            <p className="mt-4 text-xs text-zinc-500">
              Selecionado: <strong className="text-zinc-300">{active.name}</strong>{" "}
              ({active.latitude.toFixed(4)}, {active.longitude.toFixed(4)})
            </p>
          )}
        </div>
      </div>
    );
  }

  return <div ref={containerRef} className="h-full w-full" />;
}
