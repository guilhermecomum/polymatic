import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import * as Tone from "tone";
import { instruments } from "~/framework/instruments";
import { inferPatternSource } from "~/framework/patterns";

export interface MdxAudioChannel {
  pattern: string;
  sample: string;
  muted?: boolean;
}

interface MdxAudioContextValue {
  activePlayerId: string | null;
  stepByChannel: number[];
  togglePlay: (
    playerId: string,
    channels: MdxAudioChannel[],
    bpm: number
  ) => Promise<void>;
  stop: () => void;
}

const MdxAudioContext = createContext<MdxAudioContextValue | null>(null);

const INSTRUMENT_BY_NAME = new Map<string, string>(
  instruments.map((inst) => [inst.name.toLowerCase(), inst.path])
);
const VALID_PATHS = new Set<string>(instruments.map((inst) => inst.path));
const DEFAULT_SAMPLE = "/samples/claves.wav";

export function resolveSamplePath(sample?: string): string {
  if (!sample) return DEFAULT_SAMPLE;
  const trimmed = sample.trim();
  if (VALID_PATHS.has(trimmed)) return trimmed;
  return INSTRUMENT_BY_NAME.get(trimmed.toLowerCase()) ?? DEFAULT_SAMPLE;
}

export function buildPolymaticUrl(
  channels: MdxAudioChannel[],
  bpm: number
): string {
  const payload = {
    v: 2,
    bpm,
    channels: channels.map((ch) => ({
      ...inferPatternSource(ch.pattern),
      sample: resolveSamplePath(ch.sample),
      volume: 100,
      muted: Boolean(ch.muted),
    })),
  };

  const jsonStr = JSON.stringify(payload);
  let base64: string;
  if (typeof window === "undefined") {
    base64 = Buffer.from(jsonStr, "utf-8").toString("base64url");
  } else {
    const bytes = new TextEncoder().encode(jsonStr);
    let binary = "";
    for (const b of bytes) binary += String.fromCharCode(b);
    base64 = btoa(binary)
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");
  }

  return `/?data=${base64}`;
}

export function MdxAudioProvider({ children }: { children: React.ReactNode }) {
  const [activePlayerId, setActivePlayerId] = useState<string | null>(null);
  const [stepByChannel, setStepByChannel] = useState<number[]>([]);
  const requestIdRef = useRef(0);
  const nodesRef = useRef<{
    players: Tone.Player[];
    sequences: Tone.Sequence<number>[];
  } | null>(null);

  const stop = useCallback(() => {
    requestIdRef.current += 1;
    if (nodesRef.current) {
      for (const seq of nodesRef.current.sequences) {
        try {
          seq.stop();
          seq.dispose();
        } catch {
          // Ignore cleanup errors
        }
      }
      for (const player of nodesRef.current.players) {
        try {
          if (player.state === "started") player.stop();
          player.dispose();
        } catch {
          // Ignore cleanup errors
        }
      }
      nodesRef.current = null;
    }
    try {
      Tone.getDraw().cancel(0);
      Tone.getTransport().stop();
    } catch {
      // Ignore if transport wasn't initialized
    }
    setActivePlayerId(null);
    setStepByChannel([]);
  }, []);

  useEffect(() => {
    return () => {
      stop();
    };
  }, [stop]);

  const togglePlay = useCallback(
    async (playerId: string, channels: MdxAudioChannel[], bpm: number) => {
      if (activePlayerId === playerId) {
        stop();
        return;
      }

      stop();
      const requestId = requestIdRef.current;

      const createdPlayers: Tone.Player[] = [];
      const createdSequences: Tone.Sequence<number>[] = [];

      try {
        await Tone.start();
        if (requestIdRef.current !== requestId) return;

        for (const ch of channels) {
          const player = new Tone.Player({
            url: resolveSamplePath(ch.sample),
          }).toDestination();
          createdPlayers.push(player);
        }

        await Tone.loaded();

        if (requestIdRef.current !== requestId) {
          for (const p of createdPlayers) p.dispose();
          return;
        }

        const safeBpm =
          Number.isFinite(bpm) && bpm >= 1 && bpm <= 5000 ? bpm : 120;
        Tone.getTransport().bpm.value = safeBpm;

        const initialSteps = channels.map(() => 0);
        setStepByChannel(initialSteps);

        channels.forEach((ch, chIndex) => {
          const steps = ch.pattern.split("").map(Number);
          const size = steps.length;
          if (size === 0) return;

          const player = createdPlayers[chIndex];
          const seq = new Tone.Sequence<number>({
            callback: (time, step) => {
              if (requestIdRef.current !== requestId) return;
              if (!ch.muted && steps[step] === 1 && player.loaded) {
                player.start(time);
              }
              Tone.getDraw().schedule(() => {
                if (requestIdRef.current === requestId) {
                  setStepByChannel((prev) => {
                    const next = prev.slice();
                    next[chIndex] = step;
                    return next;
                  });
                }
              }, time);
            },
            events: [...Array(size).keys()],
            subdivision: `${size}n`,
          }).start(0);

          createdSequences.push(seq);
        });

        nodesRef.current = {
          players: createdPlayers,
          sequences: createdSequences,
        };
        setActivePlayerId(playerId);
        Tone.getTransport().start();
      } catch (error) {
        console.error("MDX audio playback error:", error);
        for (const s of createdSequences) {
          try {
            s.dispose();
          } catch {
            // Ignore
          }
        }
        for (const p of createdPlayers) {
          try {
            p.dispose();
          } catch {
            // Ignore
          }
        }
        if (requestIdRef.current === requestId) {
          setActivePlayerId(null);
          setStepByChannel([]);
        }
      }
    },
    [activePlayerId, stop]
  );

  return (
    <MdxAudioContext.Provider
      value={{ activePlayerId, stepByChannel, togglePlay, stop }}
    >
      {children}
    </MdxAudioContext.Provider>
  );
}

export function useMdxAudio() {
  const ctx = useContext(MdxAudioContext);
  if (!ctx) {
    throw new Error("useMdxAudio must be used within MdxAudioProvider");
  }
  return ctx;
}
