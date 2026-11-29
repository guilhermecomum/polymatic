import type { LoaderFunctionArgs, MetaFunction } from "@remix-run/node";
import { json } from "@remix-run/node";
import { Link, useLoaderData } from "@remix-run/react";
import { useEffect, useMemo, useRef, useState } from "react";
import * as Tone from "tone";
import {
  PlayIcon,
  StopIcon,
  ArrowTopRightOnSquareIcon,
  MapPinIcon,
  Cog6ToothIcon,
  MagnifyingGlassIcon,
} from "@heroicons/react/16/solid";
import { CircularPattern } from "~/components/CircularPattern";
import { RhythmMap } from "~/components/RhythmMap";
import { inferPatternSource } from "~/framework/patterns";
import {
  getMapEntries,
  getMapRoutes,
  toYoutubeEmbedUrl,
} from "~/services/map.server";
import { getUser } from "~/services/session.server";
import { encodeShareData } from "~/services/share.server";

export const meta: MetaFunction = () => {
  return [
    { title: "Mapa de Ritmos - Polymatic" },
    {
      name: "description",
      content: "Cartografia interativa de linhas-guia e ritmos pelo mundo.",
    },
  ];
};

export async function loader({ request }: LoaderFunctionArgs) {
  const [entries, routes, user] = await Promise.all([
    getMapEntries(),
    getMapRoutes(),
    getUser(request),
  ]);

  const enrichedEntries = entries.map((entry) => {
    const source = inferPatternSource(entry.pattern);
    const shareParam = encodeShareData({
      bpm: entry.bpm,
      channels: [{ ...source, sample: entry.sample }],
    });

    return {
      id: entry.id,
      name: entry.name,
      country: entry.country,
      pattern: entry.pattern,
      description: entry.description,
      youtubeEmbedUrl: toYoutubeEmbedUrl(entry.youtube_url),
      latitude: entry.latitude,
      longitude: entry.longitude,
      bpm: entry.bpm,
      sample: entry.sample,
      openInPolymaticUrl: `/?data=${shareParam}`,
    };
  });

  return json({
    entries: enrichedEntries,
    routes,
    canManage: Boolean(user?.is_admin || user?.is_cartographer),
    mapboxAccessToken: process.env.MAPBOX_ACCESS_TOKEN || null,
    mapboxStyleUrl:
      process.env.MAPBOX_STYLE_URL || "mapbox://styles/mapbox/dark-v11",
  });
}

export default function MapaPage() {
  const { entries, routes, canManage, mapboxAccessToken, mapboxStyleUrl } =
    useLoaderData<typeof loader>();

  const [selectedRouteId, setSelectedRouteId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [activeEntryId, setActiveEntryId] = useState<string | null>(
    entries[0]?.id ?? null
  );
  const [mobileView, setMobileView] = useState<"map" | "list">("map");

  // Single-entry Tone.js preview player
  const [playingEntryId, setPlayingEntryId] = useState<string | null>(null);
  const [currentStep, setCurrentStep] = useState<number | null>(null);
  const playRequestIdRef = useRef(0);
  const audioRef = useRef<{
    player: Tone.Player;
    sequence: Tone.Sequence<number>;
  } | null>(null);

  const stopPlayback = () => {
    playRequestIdRef.current += 1;
    if (audioRef.current) {
      try {
        audioRef.current.sequence.stop();
        audioRef.current.sequence.dispose();
        if (audioRef.current.player.state === "started") {
          audioRef.current.player.stop();
        }
        audioRef.current.player.dispose();
      } catch {
        // Ignore cleanup errors
      }
      audioRef.current = null;
    }
    try {
      Tone.getTransport().stop();
    } catch {
      // Ignore if transport not started
    }
    setPlayingEntryId(null);
    setCurrentStep(null);
  };

  useEffect(() => {
    return () => {
      stopPlayback();
    };
  }, []);

  const togglePlay = async (entry: (typeof entries)[number]) => {
    if (playingEntryId === entry.id) {
      stopPlayback();
      return;
    }

    stopPlayback();
    const requestId = playRequestIdRef.current;

    let player: Tone.Player | null = null;
    try {
      await Tone.start();
      if (playRequestIdRef.current !== requestId) return;

      const steps = entry.pattern.split("").map(Number);
      const size = steps.length;
      if (size === 0) return;

      player = new Tone.Player({ url: entry.sample }).toDestination();
      await Tone.loaded();

      if (playRequestIdRef.current !== requestId) {
        player.dispose();
        return;
      }

      Tone.getTransport().bpm.value = entry.bpm;

      const activePlayer = player;
      const sequence = new Tone.Sequence<number>({
        callback: (time, step) => {
          if (steps[step] === 1 && activePlayer.loaded) {
            activePlayer.start(time);
          }
          Tone.getDraw().schedule(() => {
            if (playRequestIdRef.current === requestId) {
              setCurrentStep(step);
            }
          }, time);
        },
        events: [...Array(size).keys()],
        subdivision: `${size}n`,
      }).start(0);

      audioRef.current = { player: activePlayer, sequence };
      setPlayingEntryId(entry.id);
      Tone.getTransport().start();
    } catch (error) {
      console.error("Error playing map entry preview:", error);
      if (player) {
        try {
          player.dispose();
        } catch {
          // Ignore dispose errors
        }
      }
      if (playRequestIdRef.current === requestId) {
        setPlayingEntryId(null);
        setCurrentStep(null);
      }
    }
  };

  const entryById = useMemo(
    () => new Map(entries.map((e) => [e.id, e])),
    [entries]
  );

  const activeRoute = useMemo(
    () => routes.find((r) => r.id === selectedRouteId) ?? null,
    [routes, selectedRouteId]
  );

  const visibleEntries = useMemo(() => {
    let base = entries;
    if (activeRoute) {
      base = activeRoute.entryIds
        .map((id) => entryById.get(id))
        .filter((e): e is (typeof entries)[number] => Boolean(e));
    }

    const q = search.trim().toLowerCase();
    if (!q) return base;

    return base.filter(
      (e) =>
        e.name.toLowerCase().includes(q) ||
        e.country.toLowerCase().includes(q) ||
        e.pattern.includes(q)
    );
  }, [entries, activeRoute, entryById, search]);

  const routeCoordinates = useMemo<[number, number][] | null>(() => {
    if (!activeRoute) return null;
    return visibleEntries.map((e) => [e.longitude, e.latitude]);
  }, [activeRoute, visibleEntries]);

  const activeEntry = useMemo(
    () => visibleEntries.find((e) => e.id === activeEntryId) ?? null,
    [visibleEntries, activeEntryId]
  );

  const handleSelectRoute = (routeId: string | null) => {
    setSelectedRouteId(routeId);
    if (routeId) {
      const route = routes.find((r) => r.id === routeId);
      if (route && route.entryIds[0]) {
        setActiveEntryId(route.entryIds[0]);
      }
    }
  };

  const handleSelectEntryFromMap = (id: string) => {
    setActiveEntryId(id);
    const el = document.getElementById(`map-entry-${id}`);
    el?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };

  return (
    <div className="flex h-[calc(100vh-72px)] flex-col border-t border-zinc-800 bg-black text-white">
      {/* Top toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 bg-zinc-950 px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleSelectRoute(null)}
            className={`rounded-full px-3 py-1 text-xs font-medium transition ${
              selectedRouteId === null
                ? "bg-[#cc2c11] text-white"
                : "bg-zinc-900 text-zinc-300 hover:bg-zinc-800"
            }`}
          >
            Todos ({entries.length})
          </button>
          {routes.map((route) => (
            <button
              key={route.id}
              type="button"
              onClick={() => handleSelectRoute(route.id)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                selectedRouteId === route.id
                  ? "bg-[#cc2c11] text-white"
                  : "bg-zinc-900 text-zinc-300 hover:bg-zinc-800"
              }`}
            >
              {route.name}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <MagnifyingGlassIcon className="pointer-events-none absolute left-2.5 top-2 h-4 w-4 text-zinc-500" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filtrar ritmo ou país..."
              className="w-48 rounded-md border border-zinc-800 bg-zinc-900 py-1 pl-8 pr-3 text-xs text-white placeholder-zinc-500 focus:border-[#cc2c11] focus:outline-none"
            />
          </div>

          <div className="flex rounded-md border border-zinc-800 md:hidden">
            <button
              type="button"
              onClick={() => setMobileView("map")}
              className={`px-2.5 py-1 text-xs ${
                mobileView === "map" ? "bg-[#cc2c11] text-white" : "text-zinc-400"
              }`}
            >
              Mapa
            </button>
            <button
              type="button"
              onClick={() => setMobileView("list")}
              className={`px-2.5 py-1 text-xs ${
                mobileView === "list"
                  ? "bg-[#cc2c11] text-white"
                  : "text-zinc-400"
              }`}
            >
              Lista
            </button>
          </div>

          {canManage && (
            <Link
              to="/mapa/admin"
              className="inline-flex items-center gap-1.5 rounded-md border border-zinc-700 bg-zinc-900 px-3 py-1 text-xs font-medium text-zinc-200 hover:border-[#cc2c11] hover:text-white"
            >
              <Cog6ToothIcon className="h-3.5 w-3.5" />
              Admin
            </Link>
          )}
        </div>
      </div>

      {/* Main split pane */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Left rhythm list */}
        <aside
          className={`${
            mobileView === "list" ? "flex" : "hidden"
          } w-full flex-col overflow-y-auto border-r border-zinc-800 bg-zinc-950 md:flex md:w-[420px] lg:w-[460px]`}
        >
          {activeRoute?.description && (
            <div className="border-b border-zinc-800 bg-zinc-900/60 px-4 py-3 text-xs text-zinc-300">
              <p className="font-semibold text-white">{activeRoute.name}</p>
              <p className="mt-1 text-zinc-400">{activeRoute.description}</p>
            </div>
          )}

          {visibleEntries.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center p-8 text-center text-zinc-500">
              <MapPinIcon className="mb-2 h-8 w-8" />
              <p className="text-sm">Nenhum ritmo encontrado.</p>
              {canManage && (
                <Link
                  to="/mapa/admin"
                  className="mt-3 text-xs text-red-400 hover:underline"
                >
                  Adicionar entradas no painel admin
                </Link>
              )}
            </div>
          ) : (
            <div className="divide-y divide-zinc-800/80">
              {visibleEntries.map((entry) => {
                const isActive = entry.id === activeEntryId;
                const isPlaying = entry.id === playingEntryId;

                return (
                  <article
                    key={entry.id}
                    id={`map-entry-${entry.id}`}
                    onClick={() => setActiveEntryId(entry.id)}
                    className={`cursor-pointer p-4 transition ${
                      isActive
                        ? "bg-zinc-900/90 ring-1 ring-inset ring-[#cc2c11]/70"
                        : "hover:bg-zinc-900/40"
                    }`}
                  >
                    <div className="flex items-start gap-4">
                      <CircularPattern
                        pattern={entry.pattern}
                        size={96}
                        currentStep={isPlaying ? currentStep : null}
                        className="shrink-0"
                      />

                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h2 className="text-base font-semibold text-white">
                              {entry.name}
                            </h2>
                            <p className="text-xs text-zinc-400">
                              {entry.country}
                            </p>
                          </div>
                          <span className="shrink-0 rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-[11px] text-zinc-300">
                            {entry.bpm} BPM
                          </span>
                        </div>

                        <p className="mt-1.5 font-mono text-xs tracking-wider text-red-400">
                          {entry.pattern}
                        </p>

                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              togglePlay(entry);
                            }}
                            className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium ${
                              isPlaying
                                ? "bg-white text-black"
                                : "bg-[#cc2c11] text-white hover:bg-red-700"
                            }`}
                          >
                            {isPlaying ? (
                              <>
                                <StopIcon className="h-3.5 w-3.5" />
                                Parar
                              </>
                            ) : (
                              <>
                                <PlayIcon className="h-3.5 w-3.5" />
                                Ouvir
                              </>
                            )}
                          </button>

                          <Link
                            to={entry.openInPolymaticUrl}
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-1 rounded border border-zinc-700 px-2.5 py-1 text-xs text-zinc-200 hover:border-zinc-500 hover:text-white"
                          >
                            Abrir no Polymatic
                            <ArrowTopRightOnSquareIcon className="h-3.5 w-3.5" />
                          </Link>
                        </div>
                      </div>
                    </div>

                    {entry.description && (
                      <p className="mt-3 text-sm leading-relaxed text-zinc-300">
                        {entry.description}
                      </p>
                    )}

                    {isActive && entry.youtubeEmbedUrl && (
                      <div className="mt-3 aspect-video w-full overflow-hidden rounded-lg border border-zinc-800">
                        <iframe
                          src={entry.youtubeEmbedUrl}
                          title={entry.name}
                          className="h-full w-full"
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                        />
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </aside>

        {/* Right Mapbox canvas */}
        <div
          className={`${
            mobileView === "map" ? "relative flex" : "hidden"
          } min-h-0 flex-1 md:relative md:flex`}
        >
          <RhythmMap
            accessToken={mapboxAccessToken}
            styleUrl={mapboxStyleUrl}
            entries={visibleEntries}
            routeCoordinates={routeCoordinates}
            activeEntryId={activeEntryId}
            onSelectEntry={handleSelectEntryFromMap}
          />

          {/* Mobile active-entry bottom sheet */}
          {activeEntry && (
            <div className="absolute inset-x-3 bottom-3 z-10 flex items-center gap-3 rounded-xl border border-zinc-800 bg-zinc-950/95 p-3 shadow-xl backdrop-blur md:hidden">
              <CircularPattern
                pattern={activeEntry.pattern}
                size={56}
                currentStep={playingEntryId === activeEntry.id ? currentStep : null}
                className="shrink-0"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-white">
                  {activeEntry.name}
                </p>
                <p className="truncate text-xs text-zinc-400">
                  {activeEntry.country} · {activeEntry.pattern}
                </p>
              </div>
              <button
                type="button"
                onClick={() => togglePlay(activeEntry)}
                className="rounded-md bg-[#cc2c11] p-2 text-white"
                aria-label={playingEntryId === activeEntry.id ? "Parar" : "Ouvir"}
              >
                {playingEntryId === activeEntry.id ? (
                  <StopIcon className="h-4 w-4" />
                ) : (
                  <PlayIcon className="h-4 w-4" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setMobileView("list")}
                className="rounded-md border border-zinc-700 px-2.5 py-1.5 text-xs text-zinc-200"
              >
                Detalhes
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
