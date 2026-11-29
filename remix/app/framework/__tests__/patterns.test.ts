import { expect, it, describe } from "vitest";
import {
  MAX_STEPS,
  createPattern,
  rotatePattern,
  resolvePattern,
  inferPatternSource,
  parsePatternInput,
  getPulseFrequency,
  getStepFrequency,
  frequencyToNote,
} from "../patterns";

describe("createPattern", () => {
  it("should return pattern when input is array", () => {
    const pattern = createPattern("101010");
    expect(pattern).toEqual([1, 0, 1, 0, 1, 0]);
  });

  it("should return pattern when input is 2,3 ", () => {
    const pattern = createPattern(2, 3);
    expect(pattern).toEqual([1, 0, 1]);
  });
});

describe("rotatePattern", () => {
  it("should rotate clockwise with positive offset", () => {
    const pattern = createPattern("111010");
    const rotated = rotatePattern(pattern, 1);
    expect(rotated).toEqual([0, 1, 1, 1, 0, 1]);
  });

  it("should rotate counterclockwise with negative offset", () => {
    const pattern = createPattern("111010");
    const rotated = rotatePattern(pattern, -1);
    expect(rotated).toEqual([1, 1, 0, 1, 0, 1]);
  });

  it("should not mutate the original pattern", () => {
    const pattern = createPattern("111010");
    rotatePattern(pattern, 2);
    expect(pattern).toEqual([1, 1, 1, 0, 1, 0]);
  });

  it("should wrap offsets bigger than the pattern size", () => {
    const pattern = createPattern("111010");
    expect(rotatePattern(pattern, 6)).toEqual(pattern);
    expect(rotatePattern(pattern, 7)).toEqual(rotatePattern(pattern, 1));
  });
});

describe("resolvePattern", () => {
  it("should derive the euclidean pattern from pulses and steps", () => {
    const pattern = resolvePattern({ pulses: 3, steps: 8, offset: 0 });
    expect(pattern.join("")).toEqual("10010010");
  });

  it("should apply the offset to the euclidean pattern", () => {
    const pattern = resolvePattern({ pulses: 3, steps: 8, offset: 2 });
    expect(pattern.join("")).toEqual("10100100");
  });

  it("should use customPattern when present", () => {
    const pattern = resolvePattern({
      pulses: 3,
      steps: 8,
      offset: 0,
      customPattern: "11000000",
    });
    expect(pattern.join("")).toEqual("11000000");
  });

  it("should apply the offset to customPattern too", () => {
    const pattern = resolvePattern({
      pulses: 3,
      steps: 8,
      offset: 1,
      customPattern: "11000000",
    });
    expect(pattern.join("")).toEqual("01100000");
  });
});

describe("inferPatternSource", () => {
  it("should recognize an euclidean pattern", () => {
    expect(inferPatternSource("10010010")).toEqual({
      pulses: 3,
      steps: 8,
      offset: 0,
    });
  });

  it("should recognize a rotated euclidean pattern", () => {
    expect(inferPatternSource("01001001")).toEqual({
      pulses: 3,
      steps: 8,
      offset: 1,
    });
  });

  it("should fall back to customPattern when not euclidean", () => {
    expect(inferPatternSource("1100")).toEqual({
      pulses: 2,
      steps: 4,
      offset: 0,
      customPattern: "1100",
    });
  });

  it("should round-trip through resolvePattern", () => {
    for (const pattern of ["10010010", "01001001", "1100", "0000", "1111"]) {
      const source = inferPatternSource(pattern);
      expect(resolvePattern(source).join("")).toEqual(pattern);
    }
  });
});

describe("parsePatternInput", () => {
  it("should parse euclidean pulses,steps input", () => {
    expect(parsePatternInput("3,8")).toEqual({ pulses: 3, steps: 8, offset: 0 });
  });

  it("should accept reversed steps,pulses input like the UI placeholder", () => {
    expect(parsePatternInput("3,2")).toEqual({ pulses: 2, steps: 3, offset: 0 });
  });

  it("should infer euclidean and custom binary inputs", () => {
    expect(parsePatternInput("01001001")).toEqual({
      pulses: 3,
      steps: 8,
      offset: 1,
    });
    expect(parsePatternInput("1100")).toEqual({
      pulses: 2,
      steps: 4,
      offset: 0,
      customPattern: "1100",
    });
  });

  it("should reject zero steps, lengths above MAX_STEPS, and malformed inputs", () => {
    expect(() => parsePatternInput("0,0")).toThrow("Padrão inválido!");
    expect(() => parsePatternInput(`3,${MAX_STEPS + 1}`)).toThrow(
      "Padrão inválido!"
    );
    expect(() => parsePatternInput("1".repeat(MAX_STEPS + 1))).toThrow(
      "Padrão inválido!"
    );
    expect(() => parsePatternInput("")).toThrow("Padrão inválido!");
    expect(() => parsePatternInput("abc")).toThrow("Padrão inválido!");
  });
});

describe("rhythm-to-pitch helpers", () => {
  it("computes pulse and step frequencies from 1-bar = 4 beats", () => {
    expect(getPulseFrequency(4, 120)).toBe(2);
    expect(getPulseFrequency(4, 5000)).toBeCloseTo(83.333, 2);
    expect(getStepFrequency(12, 130)).toBeCloseTo(6.5, 4);
    expect(getPulseFrequency(0, 120)).toBe(0);
    expect(getPulseFrequency(4, 0)).toBe(0);
  });

  it("maps audio-rate frequencies (>= 20 Hz) to musical notes", () => {
    expect(frequencyToNote(19.9)).toBeNull();
    expect(frequencyToNote(440)).toEqual({ note: "A4", cents: 0 });
    expect(frequencyToNote(220)).toEqual({ note: "A3", cents: 0 });
    // 3:4:5 polyrhythm at 5000 BPM forms a B1 - E2 - G#2 major triad
    expect(frequencyToNote(getPulseFrequency(3, 5000))?.note).toBe("B1");
    expect(frequencyToNote(getPulseFrequency(4, 5000))?.note).toBe("E2");
    expect(frequencyToNote(getPulseFrequency(5, 5000))?.note).toBe("G#2");
  });
});
