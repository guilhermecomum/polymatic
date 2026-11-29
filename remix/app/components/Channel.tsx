import { Button } from "~/components/button";
import { TrashIcon } from "@heroicons/react/16/solid";
import Guia from "./Guia";
import * as Tone from "tone";
import { type ChangeEvent, useEffect, useRef, useState } from "react";
import {
  frequencyToNote,
  getPulseFrequency,
  resolvePattern,
} from "~/framework/patterns";
import { instruments } from "~/framework/instruments";

type Channel = {
  id: number;
  pulses: number;
  steps: number;
  offset: number;
  customPattern?: string;
  sample: string;
  volume: number;
  muted: boolean;
};

function Channel({
  track,
  bpm = 120,
  onDelete,
  onEditInstrument,
  onEditPattern,
  onEditOffset,
  onEditVolume,
  onEditMuted,
}: {
  track: Channel;
  bpm?: number;
  onDelete: (id: number) => void;
  onEditInstrument: (id: number, sample: string) => void;
  onEditPattern: (id: number, pattern: string) => void;
  onEditOffset: (id: number, offset: number) => void;
  onEditVolume: (id: number, volume: number) => void;
  onEditMuted: (id: number, muted: boolean) => void;
}) {
  const { id, sample, offset, volume, muted } = track;
  const [currentStep, setCurrentStep] = useState<number>(0);

  const playerRef = useRef<Tone.Player | null>(null);
  const sequenceRef = useRef<Tone.Sequence | null>(null);
  const channelRef = useRef<Tone.Channel | null>(null);
  const lastDrawTimeRef = useRef<number>(-Infinity);
  // O padrão binário é sempre derivado do estado canônico
  // {pulses, steps, offset, customPattern?} — nunca armazenado
  const necklace = resolvePattern(track);
  const pattern = necklace.join("");
  const size = necklace.length;
  const activePulses = necklace.reduce<number>((sum, step) => sum + step, 0);
  const pulseHz = getPulseFrequency(activePulses, bpm);
  const pitch = frequencyToNote(pulseHz);

  useEffect(() => {
    // Start audio context on user interaction
    const startAudio = async () => {
      await Tone.start();
      console.log("Audio context started");
    };

    startAudio();
  }, []);

  useEffect(() => {
    let isActive = true;

    const channel = new Tone.Channel({
      volume: percentToDb(volume),
      mute: muted,
    }).toDestination();
    channelRef.current = channel;

    const player = new Tone.Player({
      url: sample,
    }).connect(channel);

    playerRef.current = player;

    const MIN_DRAW_INTERVAL_SEC = 1 / 30;
    lastDrawTimeRef.current = -Infinity;

    const tick = (time: number, step: number) => {
      if (!isActive) return;

      if (necklace[step] && playerRef.current?.loaded) {
        playerRef.current.start(time);
      }

      // Throttle UI redraws above 30 steps/sec so high-BPM / audio-rate
      // rhythms don't flood Tone.Draw and React on the main thread
      if (time - lastDrawTimeRef.current >= MIN_DRAW_INTERVAL_SEC) {
        lastDrawTimeRef.current = time;
        Tone.getDraw().schedule(() => {
          if (isActive) {
            setCurrentStep(step);
          }
        }, time);
      }
    };

    const sequence = new Tone.Sequence({
      callback: tick,
      events: [...Array(size).keys()],
      subdivision: `${size}n`,
    }).start(0);

    sequenceRef.current = sequence;

    if (Tone.getContext().transport.state !== "started") {
      Tone.getContext().transport.start();
    }

    return () => {
      isActive = false;
      try {
        // Check if the sequence is actually playing before stopping it
        if (sequenceRef.current && sequenceRef.current.state === "started") {
          sequenceRef.current.stop();
        }

        if (sequenceRef.current) {
          sequenceRef.current.dispose();
        }

        if (playerRef.current) {
          // Stop only if the player is active
          if (playerRef.current.state === "started") {
            playerRef.current.stop();
          }
          playerRef.current.dispose();
        }

        if (channelRef.current) {
          channelRef.current.dispose();
        }
      } catch (error) {
        console.error("Error during cleanup:", error);
      }
    };
  }, [pattern, sample, size]);

  useEffect(() => {
    channelRef.current?.set({
      volume: percentToDb(volume),
      mute: muted,
    });
  }, [volume, muted]);

  const handleDelete = () => {
    onDelete(id);
  };

  const toggleMute = (e: ChangeEvent<HTMLInputElement>) => {
    channelRef.current?.set({
      mute: e.target.checked,
    });
    onEditMuted(id, e.target.checked);
  };

  const handleEdit = (id: number, sample: string) =>
    onEditInstrument(id, sample);

  function percentToDb(percent: number) {
    if (percent <= 0) return -1000; // Silence
    if (percent >= 100) return 0; // Maximum
    return percent * 0.3 - 24;
  }

  const handleVolume = (value: number) => {
    channelRef.current?.set({
      volume: percentToDb(value),
    });
    onEditVolume(id, value);
  };

  const handleRotate = (value: number) => {
    onEditOffset(id, value);
  };

  return (
    <div key={id}>
      <div className="flex flex-col rounded-md shadow-sm space-x-2">
        <div className="space-x-2">
          <Guia
            id={id}
            pattern={pattern}
            currentStep={currentStep}
            onEdit={onEditPattern}
          />
        </div>
        <div className="flex flex-col space-y-4 justify-center items-center">
          <div className="text-center">
            <p>Padrão: {pattern}</p>
            {pitch && (
              <p className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-red-950/80 px-2.5 py-0.5 font-mono text-xs text-red-300 border border-red-800/70">
                <span>♪ {pitch.note}</span>
                <span className="text-red-400/80">
                  ({pitch.cents >= 0 ? `+${pitch.cents}` : pitch.cents}¢)
                </span>
                <span>· {pulseHz.toFixed(1)} Hz</span>
              </p>
            )}
          </div>
          <div className="flex space-x-2">
            <span>Rotação:</span>
            <input
              type="range"
              id="rotation"
              name="rotation"
              min={0}
              max={Math.max(size - 1, 0)}
              step={1}
              value={offset}
              onChange={(e) => handleRotate(Number(e.target.value))}
            />
          </div>

          <div className="flex space-x-2">
            <span>Volume:</span>
            <input
              type="range"
              id="volume"
              name="volume"
              min={0}
              max={100}
              value={volume}
              onChange={(e) => handleVolume(Number(e.target.value))}
            />
            <span>{volume}%</span>
          </div>

          <div className="flex space-x-2">
            <span>Instrumento: </span>
            <select
              name="sample"
              className="text-black rounded-md px-2"
              value={sample}
              onChange={(e) => handleEdit(track.id, e.currentTarget.value)}
            >
              {instruments.map((instrument) => (
                <option key={instrument.name} value={instrument.path}>
                  {instrument.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-between w-full px-4 items-center">
            <div className="flex flex-col items-center">
              <label className="switch">
                <input
                  type="checkbox"
                  checked={muted}
                  onChange={(e) => toggleMute(e)}
                />
                <span className="slider round"></span>
              </label>
              <span>mute</span>
            </div>

            <Button onClick={() => handleDelete()} className="rounded">
              <TrashIcon className="h-4 w-4 text-white" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export { Channel };
