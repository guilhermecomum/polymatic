import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link } from "@remix-run/react";
import {
  PlayIcon,
  StopIcon,
  ArrowTopRightOnSquareIcon,
} from "@heroicons/react/16/solid";
import {
  getIntervalVector,
  inferPatternSource,
  resolvePattern,
  toBoxNotation,
} from "~/framework/patterns";
import {
  buildPolymaticUrl,
  resolveSamplePath,
  useMdxAudio,
} from "./MdxAudioContext";

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

export interface RhythmPlayerProps {
  pulses?: number;
  steps?: number;
  offset?: number;
  pattern?: string;
  bpm?: number;
  sample?: string;
  label?: string;
  subtitle?: string;
  showIntervals?: boolean;
  allowRotate?: boolean;
  size?: number;
}

export function RhythmPlayer({
  pulses,
  steps,
  offset: initialOffset = 0,
  pattern: rawPattern,
  bpm = 120,
  sample = "claves",
  label,
  subtitle,
  showIntervals = true,
  allowRotate = true,
  size = 180,
}: RhythmPlayerProps) {
  const playerId = useId();
  const { activePlayerId, stepByChannel, togglePlay, stop } = useMdxAudio();
  const isPlaying = activePlayerId === playerId;
  const currentStep = isPlaying ? (stepByChannel[0] ?? 0) : null;

  const baseSource = useMemo(() => {
    if (rawPattern && /^[01]+$/.test(rawPattern) && rawPattern.length <= 64) {
      return inferPatternSource(rawPattern);
    }
    const safeSteps = Math.max(1, Math.min(64, Math.round(steps ?? 8)));
    const safePulses = Math.max(0, Math.min(safeSteps, Math.round(pulses ?? 3)));
    const safeOffset =
      ((Math.round(initialOffset) % safeSteps) + safeSteps) % safeSteps;
    return { pulses: safePulses, steps: safeSteps, offset: safeOffset };
  }, [rawPattern, pulses, steps, initialOffset]);

  const [offset, setOffset] = useState(baseSource.offset);

  useEffect(() => {
    setOffset(baseSource.offset);
  }, [baseSource.offset, baseSource.pulses, baseSource.steps, baseSource.customPattern]);

  const necklace = useMemo(
    () => resolvePattern({ ...baseSource, offset }),
    [baseSource, offset]
  );

  const binary = useMemo(() => necklace.join(""), [necklace]);
  const intervals = useMemo(() => getIntervalVector(necklace), [necklace]);
  const boxNotation = useMemo(() => toBoxNotation(necklace), [necklace]);
  const samplePath = useMemo(() => resolveSamplePath(sample), [sample]);
  const openUrl = useMemo(
    () => buildPolymaticUrl([{ pattern: binary, sample: samplePath }], bpm),
    [binary, samplePath, bpm]
  );

  const canvasRef = useRef<HTMLCanvasElement>(null);

  useIsomorphicLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);

    const n = necklace.length;
    if (n === 0) return;

    const cx = size / 2;
    const cy = size / 2;
    const radius = size * 0.34;
    const labelRadius = size * 0.45;
    const angleStep = (2 * Math.PI) / n;
    const startAngle = -0.5 * Math.PI;

    // Guide circle
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "#52525b";
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, 2 * Math.PI);
    ctx.stroke();

    const positions: Array<[number, number]> = [];
    const activePositions: Array<[number, number]> = [];

    for (let i = 0; i < n; i++) {
      const a = startAngle + angleStep * i;
      const x = Math.cos(a) * radius + cx;
      const y = Math.sin(a) * radius + cy;
      positions.push([x, y]);
      if (necklace[i] === 1) {
        activePositions.push([x, y]);
      }

      // Step numbers around outer rim (for readable step counts <= 16)
      if (n <= 16) {
        const lx = Math.cos(a) * labelRadius + cx;
        const ly = Math.sin(a) * labelRadius + cy;
        ctx.fillStyle = i === 0 ? "#f4f4f5" : "#71717a";
        ctx.font = `${i === 0 ? "600 " : ""}10px ui-monospace, monospace`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(String(i), lx, ly);
      }
    }

    // Polygon connecting onsets
    if (activePositions.length >= 2) {
      ctx.strokeStyle = "#cc2c11";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(activePositions[0][0], activePositions[0][1]);
      for (let i = 1; i < activePositions.length; i++) {
        ctx.lineTo(activePositions[i][0], activePositions[i][1]);
      }
      ctx.closePath();
      ctx.stroke();

      // Inter-onset interval labels along edges (like Toussaint Fig. 1)
      if (showIntervals && activePositions.length <= 9 && intervals.length === activePositions.length) {
        ctx.font = "600 10px ui-monospace, monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        for (let i = 0; i < activePositions.length; i++) {
          const [x1, y1] = activePositions[i];
          const [x2, y2] = activePositions[(i + 1) % activePositions.length];
          const mx = (x1 + x2) / 2;
          const my = (y1 + y2) / 2;
          // Push label slightly inward toward center
          const ix = mx + (cx - mx) * 0.22;
          const iy = my + (cy - my) * 0.22;
          ctx.fillStyle = "#fca5a5";
          ctx.fillText(String(intervals[i]), ix, iy);
        }
      }
    }

    // Step dots
    for (let i = 0; i < n; i++) {
      const [x, y] = positions[i];
      const isOn = necklace[i] === 1;
      const isCurrent = currentStep === i;

      ctx.beginPath();
      ctx.arc(x, y, isCurrent ? 6.5 : isOn ? 4.8 : 2.8, 0, 2 * Math.PI);
      ctx.fillStyle = isCurrent ? "#ffffff" : isOn ? "#ef4444" : "#71717a";
      ctx.fill();

      if (isCurrent) {
        ctx.strokeStyle = "#ef4444";
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
  }, [necklace, currentStep, size, showIntervals, intervals]);

  const handleOffsetChange = (nextOffset: number) => {
    setOffset(nextOffset);
    if (isPlaying) {
      const nextBinary = resolvePattern({ ...baseSource, offset: nextOffset }).join(
        ""
      );
      stop();
      togglePlay(playerId, [{ pattern: nextBinary, sample: samplePath }], bpm);
    }
  };

  return (
    <div className="my-4 flex flex-col items-center rounded-xl border border-zinc-800 bg-zinc-950/90 p-4 text-center">
      <div className="mb-1 flex flex-wrap items-center justify-center gap-2">
        <span className="font-semibold text-white">
          {label || `E(${baseSource.pulses}, ${baseSource.steps})`}
        </span>
        {!baseSource.customPattern && (
          <span className="rounded bg-zinc-900 px-1.5 py-0.5 font-mono text-[11px] text-red-400">
            E({baseSource.pulses},{baseSource.steps})
            {offset > 0 ? ` +${offset}` : ""}
          </span>
        )}
      </div>
      {subtitle && <p className="mb-2 text-xs text-zinc-400">{subtitle}</p>}

      <canvas
        ref={canvasRef}
        style={{ width: size, height: size }}
        className="my-1"
      />

      <div className="mt-1 space-y-0.5 font-mono text-xs">
        <p className="text-zinc-200">{boxNotation}</p>
        {intervals.length > 0 && (
          <p className="text-zinc-500">
            Vetor de intervalos: ({intervals.join("")}) · {bpm} BPM
          </p>
        )}
      </div>

      {allowRotate && baseSource.steps > 1 && (
        <label className="mt-3 flex w-full max-w-[200px] items-center gap-2 text-xs text-zinc-400">
          <span>Rotação:</span>
          <input
            type="range"
            min={0}
            max={baseSource.steps - 1}
            value={offset}
            onChange={(e) => handleOffsetChange(Number(e.target.value))}
            className="flex-1 accent-[#cc2c11]"
          />
          <span className="w-4 text-right font-mono text-zinc-300">{offset}</span>
        </label>
      )}

      <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={() =>
            togglePlay(playerId, [{ pattern: binary, sample: samplePath }], bpm)
          }
          className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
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
          to={openUrl}
          className="inline-flex items-center gap-1 rounded-md border border-zinc-700 px-2.5 py-1.5 text-xs text-zinc-300 hover:border-zinc-500 hover:text-white"
        >
          Abrir no Polymatic
          <ArrowTopRightOnSquareIcon className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );
}
