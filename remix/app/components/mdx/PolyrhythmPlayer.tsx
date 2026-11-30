import { useId, useMemo, useState } from "react";
import { Link } from "@remix-run/react";
import {
  PlayIcon,
  StopIcon,
  ArrowTopRightOnSquareIcon,
} from "@heroicons/react/16/solid";
import { CircularPattern } from "~/components/CircularPattern";
import { inferPatternSource, resolvePattern } from "~/framework/patterns";
import {
  buildPolymaticUrl,
  resolveSamplePath,
  useMdxAudio,
} from "./MdxAudioContext";

export interface PolyrhythmChannelInput {
  pulses?: number;
  steps?: number;
  offset?: number;
  pattern?: string;
  sample?: string;
  label?: string;
}

export interface PolyrhythmPlayerProps {
  channels: PolyrhythmChannelInput[];
  bpm?: number;
  label?: string;
}

export function PolyrhythmPlayer({
  channels: rawChannels,
  bpm: initialBpm = 120,
  label,
}: PolyrhythmPlayerProps) {
  const playerId = useId();
  const { activePlayerId, stepByChannel, togglePlay, stop } = useMdxAudio();
  const isPlaying = activePlayerId === playerId;
  const [bpm, setBpm] = useState(
    Math.max(20, Math.min(300, Math.round(initialBpm)))
  );
  const [mutedMap, setMutedMap] = useState<Record<number, boolean>>({});

  const resolvedChannels = useMemo(() => {
    return rawChannels.slice(0, 6).map((ch, idx) => {
      const source =
        ch.pattern && /^[01]+$/.test(ch.pattern) && ch.pattern.length <= 64
          ? inferPatternSource(ch.pattern)
          : {
              pulses: Math.max(0, Math.min(64, Math.round(ch.pulses ?? 3))),
              steps: Math.max(1, Math.min(64, Math.round(ch.steps ?? 8))),
              offset: Math.max(0, Math.round(ch.offset ?? 0)),
            };
      const pattern = resolvePattern(source).join("");
      return {
        label: ch.label || `Canal ${idx + 1} (${source.pulses},${source.steps})`,
        pattern,
        sample: resolveSamplePath(ch.sample),
      };
    });
  }, [rawChannels]);

  const audioChannels = useMemo(
    () =>
      resolvedChannels.map((ch, i) => ({
        pattern: ch.pattern,
        sample: ch.sample,
        muted: Boolean(mutedMap[i]),
      })),
    [resolvedChannels, mutedMap]
  );

  const openUrl = useMemo(
    () => buildPolymaticUrl(audioChannels, bpm),
    [audioChannels, bpm]
  );

  const toggleMute = (idx: number) => {
    const nextMuted = { ...mutedMap, [idx]: !mutedMap[idx] };
    setMutedMap(nextMuted);
    if (isPlaying) {
      const nextAudio = resolvedChannels.map((ch, i) => ({
        pattern: ch.pattern,
        sample: ch.sample,
        muted: Boolean(nextMuted[i]),
      }));
      stop();
      togglePlay(playerId, nextAudio, bpm);
    }
  };

  if (resolvedChannels.length === 0) return null;

  return (
    <div className="my-6 rounded-xl border border-zinc-800 bg-zinc-950 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-3">
        <div>
          <h4 className="text-sm font-semibold text-white">
            {label || "Polirritmia Interativa"}
          </h4>
          <p className="text-xs text-zinc-400">
            Ouça os padrões sobrepostos em tempo real ({bpm} BPM)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1.5 text-xs text-zinc-400">
            <span>BPM</span>
            <input
              type="range"
              min={40}
              max={240}
              value={bpm}
              onChange={(e) => {
                const next = Number(e.target.value);
                setBpm(next);
                if (isPlaying) {
                  stop();
                  togglePlay(playerId, audioChannels, next);
                }
              }}
              className="w-24 accent-[#cc2c11]"
            />
          </label>

          <button
            type="button"
            onClick={() => togglePlay(playerId, audioChannels, bpm)}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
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
                Ouvir juntos
              </>
            )}
          </button>

          <Link
            to={openUrl}
            className="inline-flex items-center gap-1 rounded-md border border-zinc-700 px-2.5 py-1.5 text-xs text-zinc-300 hover:border-zinc-500 hover:text-white"
          >
            Abrir no Polymatic
            <ArrowTopRightOnSquareIcon className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {resolvedChannels.map((ch, idx) => {
          const muted = Boolean(mutedMap[idx]);
          return (
            <div
              key={idx}
              className={`flex flex-col items-center rounded-lg border p-3 transition ${
                muted
                  ? "border-zinc-800/60 bg-zinc-900/30 opacity-50"
                  : "border-zinc-800 bg-zinc-900/60"
              }`}
            >
              <p className="text-xs font-medium text-white">{ch.label}</p>
              <CircularPattern
                pattern={ch.pattern}
                size={110}
                currentStep={isPlaying && !muted ? (stepByChannel[idx] ?? 0) : null}
                className="my-1"
              />
              <p className="font-mono text-[11px] text-zinc-400">{ch.pattern}</p>
              <button
                type="button"
                onClick={() => toggleMute(idx)}
                className="mt-2 rounded border border-zinc-700 px-2 py-0.5 text-[11px] text-zinc-300 hover:border-zinc-500"
              >
                {muted ? "Ativar" : "Silenciar"}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
