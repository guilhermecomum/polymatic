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

export {
  MAX_STEPS,
  createPattern,
  rotatePattern,
  resolvePattern,
  inferPatternSource,
  parsePatternInput,
};
export type { PatternSource };
