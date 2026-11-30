import { getPattern } from "./euclidean-rhythms";

const MAX_STEPS = 64;

type PatternSource = {
  pulses: number;
  steps: number;
  offset: number;
  customPattern?: string;
};

function createPattern(pulse: string): (0 | 1)[];
function createPattern(pulse: number, steps: number): (0 | 1)[];
function createPattern(pulses: unknown, steps?: unknown) {
  if (typeof pulses === "number" && steps) {
    if ((steps as number) < pulses) {
      throw new Error("Pulses are bigger then steps");
    }
    return getPattern(pulses, steps as number);
  } else if (typeof pulses === "string") {
    steps = pulses.length;
    return pulses.split("").map(Number);
  }
}

function rotatePattern(pattern: (0 | 1)[], offset: number): (0 | 1)[] {
  const size = pattern.length;
  if (size === 0) return [];

  const shift = ((offset % size) + size) % size;
  return pattern.map((_, i) => pattern[(i - shift + size) % size]);
}

function resolvePattern(source: PatternSource): (0 | 1)[] {
  const base = source.customPattern
    ? (source.customPattern.split("").map(Number) as (0 | 1)[])
    : (getPattern(source.pulses, source.steps) as (0 | 1)[]);

  return rotatePattern(base, source.offset);
}

function inferPatternSource(pattern: string): PatternSource {
  const steps = pattern.length;
  const pulses = pattern.split("").filter((step) => step === "1").length;
  const base = getPattern(pulses, steps) as (0 | 1)[];

  for (let offset = 0; offset < steps; offset++) {
    if (rotatePattern(base, offset).join("") === pattern) {
      return { pulses, steps, offset };
    }
  }

  return { pulses, steps, offset: 0, customPattern: pattern };
}

function parsePatternInput(input: string): PatternSource {
  const isEuclidean = /^(\d+),(\d+)$/;
  const isBinary = /^[01]+$/;

  if (isEuclidean.test(input)) {
    const [pulses, steps] = input
      .split(",")
      .map((number) => parseInt(number, 10))
      .sort((a, b) => a - b);

    if (steps < 1 || steps > MAX_STEPS) {
      throw new Error("Padrão inválido!");
    }

    return { pulses, steps, offset: 0 };
  }

  if (isBinary.test(input) && input.length <= MAX_STEPS) {
    // Reconhece strings binárias que são padrões euclidianos (rotacionados
    // ou não); o que não for euclidiano vira customPattern
    return inferPatternSource(input);
  }

  throw new Error("Padrão inválido!");
}

const NOTE_NAMES = [
  "C",
  "C#",
  "D",
  "D#",
  "E",
  "F",
  "F#",
  "G",
  "G#",
  "A",
  "A#",
  "B",
] as const;

const PITCH_THRESHOLD_HZ = 20;

function getPulseFrequency(pulses: number, bpm: number): number {
  if (pulses <= 0 || bpm <= 0 || !Number.isFinite(bpm)) return 0;
  return (pulses * bpm) / 240;
}

function getStepFrequency(steps: number, bpm: number): number {
  if (steps <= 0 || bpm <= 0 || !Number.isFinite(bpm)) return 0;
  return (steps * bpm) / 240;
}

function frequencyToNote(
  hz: number
): { note: string; cents: number } | null {
  if (!Number.isFinite(hz) || hz < PITCH_THRESHOLD_HZ) return null;

  const midi = 69 + 12 * Math.log2(hz / 440);
  const nearest = Math.round(midi);
  const cents = Math.round((midi - nearest) * 100);
  const noteName = NOTE_NAMES[((nearest % 12) + 12) % 12];
  const octave = Math.floor(nearest / 12) - 1;

  return { note: `${noteName}${octave}`, cents };
}

function getIntervalVector(pattern: (0 | 1)[]): number[] {
  const onsets: number[] = [];
  for (let i = 0; i < pattern.length; i++) {
    if (pattern[i] === 1) onsets.push(i);
  }
  if (onsets.length === 0) return [];
  if (onsets.length === 1) return [pattern.length];

  const intervals: number[] = [];
  for (let i = 0; i < onsets.length; i++) {
    const current = onsets[i];
    const next = i + 1 < onsets.length ? onsets[i + 1] : onsets[0] + pattern.length;
    intervals.push(next - current);
  }
  return intervals;
}

function toBoxNotation(pattern: (0 | 1)[]): string {
  return `[${pattern.map((b) => (b === 1 ? "x" : ".")).join(" ")}]`;
}

function getBjorklundSteps(pulses: number, steps: number): string[][] {
  if (steps < 1 || pulses < 0 || pulses > steps) return [];
  let head: string[] = Array.from({ length: pulses }, () => "1");
  let remainder: string[] = Array.from({ length: steps - pulses }, () => "0");

  const history: string[][] = [[...head, ...remainder]];

  while (head.length > 0 && remainder.length > 1) {
    const minLen = Math.min(head.length, remainder.length);
    const nextHead: string[] = [];
    for (let i = 0; i < minLen; i++) {
      nextHead.push(head[i] + remainder[i]);
    }

    if (minLen === head.length) {
      remainder = remainder.slice(minLen);
      head = nextHead;
    } else {
      remainder = head.slice(minLen);
      head = nextHead;
    }

    history.push([...head, ...remainder]);
  }

  return history;
}

export {
  MAX_STEPS,
  PITCH_THRESHOLD_HZ,
  createPattern,
  rotatePattern,
  resolvePattern,
  inferPatternSource,
  parsePatternInput,
  getPulseFrequency,
  getStepFrequency,
  frequencyToNote,
  getIntervalVector,
  toBoxNotation,
  getBjorklundSteps,
};
export type { PatternSource };
