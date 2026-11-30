import { describe, it, expect, vi, beforeEach } from "vitest";
import { resolvePattern, MAX_STEPS } from "~/framework/patterns";

const mockExecuteTakeFirst = vi.fn();
const mockExecute = vi.fn();

vi.mock("~/db", () => ({
  db: {
    selectFrom: vi.fn(() => {
      const chain = {
        selectAll: () => chain,
        where: () => chain,
        orderBy: () => chain,
        executeTakeFirst: mockExecuteTakeFirst,
        execute: mockExecute,
      };
      return chain;
    }),
  },
}));

import {
  SHARE_FORMAT_VERSION,
  encodeShareData,
  decodeShareData,
  getAppUrl,
  parseLegacyGuias,
  normalizeChannels,
  getCompositionBySlug,
  getCompositionsByUser,
  getCompositionsByFolder,
} from "../share.server";

const SAMPLE = "/samples/brazilian-percussion/agogo1.wav";

describe("normalizeChannels", () => {
  it("should accept valid v2 channels and preserve optional fields", () => {
    const input = [
      { pulses: 3, steps: 8, offset: 2, sample: SAMPLE, volume: 80, muted: true },
      {
        pulses: 2,
        steps: 4,
        offset: 1,
        customPattern: "1100",
        sample: SAMPLE,
        extraIgnoredField: "should-be-stripped",
      },
    ];

    expect(normalizeChannels(input)).toEqual([
      { pulses: 3, steps: 8, offset: 2, sample: SAMPLE, volume: 80, muted: true },
      { pulses: 2, steps: 4, offset: 1, customPattern: "1100", sample: SAMPLE },
    ]);
  });

  it("should convert v1 binary channels to canonical v2 format", () => {
    const input = [
      { pattern: "10010010", sample: SAMPLE },
      { pattern: "01001001", sample: SAMPLE },
      { pattern: "1100", sample: SAMPLE },
    ];

    expect(normalizeChannels(input)).toEqual([
      { pulses: 3, steps: 8, offset: 0, sample: SAMPLE },
      { pulses: 3, steps: 8, offset: 1, sample: SAMPLE },
      { pulses: 2, steps: 4, offset: 0, customPattern: "1100", sample: SAMPLE },
    ]);
  });

  it("should reject non-arrays and malformed channel objects", () => {
    expect(normalizeChannels(null)).toBeNull();
    expect(normalizeChannels("not-an-array")).toBeNull();
    expect(normalizeChannels([null])).toBeNull();
    expect(normalizeChannels([{ pulses: 3, steps: 8, offset: 0 }])).toBeNull();
    expect(
      normalizeChannels([
        { pulses: 3, steps: 8, offset: 0, sample: "a".repeat(256) },
      ])
    ).toBeNull();
  });

  it("should reject invalid v1 binary patterns", () => {
    expect(normalizeChannels([{ pattern: "", sample: SAMPLE }])).toBeNull();
    expect(normalizeChannels([{ pattern: "102", sample: SAMPLE }])).toBeNull();
    expect(
      normalizeChannels([
        { pattern: "1".repeat(MAX_STEPS + 1), sample: SAMPLE },
      ])
    ).toBeNull();
  });

  it("should reject out-of-bounds or non-integer v2 parameters", () => {
    const invalid = [
      { pulses: 0, steps: 0, offset: 0, sample: SAMPLE },
      { pulses: 3, steps: MAX_STEPS + 1, offset: 0, sample: SAMPLE },
      { pulses: -1, steps: 8, offset: 0, sample: SAMPLE },
      { pulses: 9, steps: 8, offset: 0, sample: SAMPLE },
      { pulses: 3, steps: 8, offset: -1, sample: SAMPLE },
      { pulses: 3, steps: 8, offset: 8, sample: SAMPLE },
      { pulses: 1.5, steps: 8, offset: 0, sample: SAMPLE },
    ];

    for (const ch of invalid) {
      expect(normalizeChannels([ch])).toBeNull();
    }
  });

  it("should validate customPattern length, alphabet, and pulse count", () => {
    expect(
      normalizeChannels([
        { pulses: 2, steps: 4, offset: 0, customPattern: "110", sample: SAMPLE },
      ])
    ).toBeNull();
    expect(
      normalizeChannels([
        { pulses: 2, steps: 4, offset: 0, customPattern: "1200", sample: SAMPLE },
      ])
    ).toBeNull();
    expect(
      normalizeChannels([
        { pulses: 3, steps: 4, offset: 0, customPattern: "1100", sample: SAMPLE },
      ])
    ).toBeNull();
  });

  it("should validate volume and muted fields", () => {
    expect(
      normalizeChannels([
        { pulses: 3, steps: 8, offset: 0, sample: SAMPLE, volume: -1 },
      ])
    ).toBeNull();
    expect(
      normalizeChannels([
        { pulses: 3, steps: 8, offset: 0, sample: SAMPLE, volume: 101 },
      ])
    ).toBeNull();
    expect(
      normalizeChannels([
        { pulses: 3, steps: 8, offset: 0, sample: SAMPLE, volume: Number.NaN },
      ])
    ).toBeNull();
    expect(
      normalizeChannels([
        {
          pulses: 3,
          steps: 8,
          offset: 0,
          sample: SAMPLE,
          volume: Number.POSITIVE_INFINITY,
        },
      ])
    ).toBeNull();
    expect(
      normalizeChannels([
        { pulses: 3, steps: 8, offset: 0, sample: SAMPLE, muted: "true" },
      ])
    ).toBeNull();
  });
});

describe("encodeShareData / decodeShareData", () => {
  it("should stamp format version 2 and round-trip v2 payloads", () => {
    const payload = {
      bpm: 135,
      channels: [
        { pulses: 3, steps: 8, offset: 2, sample: SAMPLE, volume: 75, muted: false },
        {
          pulses: 2,
          steps: 4,
          offset: 1,
          customPattern: "1100",
          sample: SAMPLE,
          volume: 50,
          muted: true,
        },
      ],
    };

    const encoded = encodeShareData(payload);
    const rawDecoded = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf-8")
    );
    expect(rawDecoded.v).toBe(SHARE_FORMAT_VERSION);

    expect(decodeShareData(encoded)).toEqual({
      v: SHARE_FORMAT_VERSION,
      ...payload,
    });
  });

  it("should decode legacy v1 share payloads and preserve derived patterns", () => {
    const v1Payload = {
      bpm: 110,
      channels: [
        { pattern: "01001001", sample: SAMPLE },
        { pattern: "1100", sample: SAMPLE },
      ],
    };
    const encodedV1 = Buffer.from(JSON.stringify(v1Payload), "utf-8").toString(
      "base64url"
    );

    const decoded = decodeShareData(encodedV1);
    expect(decoded).toEqual({
      v: SHARE_FORMAT_VERSION,
      bpm: 110,
      channels: [
        { pulses: 3, steps: 8, offset: 1, sample: SAMPLE },
        { pulses: 2, steps: 4, offset: 0, customPattern: "1100", sample: SAMPLE },
      ],
    });

    expect(decoded!.channels.map((ch) => resolvePattern(ch).join(""))).toEqual([
      "01001001",
      "1100",
    ]);
  });

  it("should default invalid bpm to 120 and return null on invalid payloads", () => {
    const encodedNoBpm = Buffer.from(
      JSON.stringify({
        channels: [{ pulses: 3, steps: 8, offset: 0, sample: SAMPLE }],
      }),
      "utf-8"
    ).toString("base64url");

    expect(decodeShareData(encodedNoBpm)?.bpm).toBe(120);
    expect(decodeShareData("not-valid-json")).toBeNull();

    const encodedBadChannels = Buffer.from(
      JSON.stringify({ channels: [{ pattern: "abc", sample: SAMPLE }], bpm: 120 }),
      "utf-8"
    ).toString("base64url");
    expect(decodeShareData(encodedBadChannels)).toBeNull();
  });
});

describe("parseLegacyGuias", () => {
  it("should convert legacy CRA guias JSON to v2 ShareData", () => {
    const legacy = JSON.stringify([
      { sequence: "01001001", tempo: "128", sample: "agogo1" },
      { sequence: "1100", tempo: 128, sample: "custom-sound" },
    ]);

    expect(parseLegacyGuias(legacy)).toEqual({
      v: SHARE_FORMAT_VERSION,
      bpm: 128,
      channels: [
        {
          pulses: 3,
          steps: 8,
          offset: 1,
          sample: "/samples/brazilian-percussion/agogo1.wav",
        },
        {
          pulses: 2,
          steps: 4,
          offset: 0,
          customPattern: "1100",
          sample: "/samples/custom-sound.wav",
        },
      ],
    });
  });

  it("should handle double-URL-encoded legacy CRA links", () => {
    const legacyUrl = new URL(
      "http://localhost:5173/guias?guias=%5B%257B%2522sequence%2522:%252210000000%2522,%2522tempo%2522:120,%2522sample%2522:%2522agogo1%2522%257D,%257B%2522sequence%2522:%252210010010%2522,%2522tempo%2522:120,%2522sample%2522:%2522block2%2522%257D%5D"
    );
    const guiasParam = legacyUrl.searchParams.get("guias")!;

    expect(parseLegacyGuias(guiasParam)).toEqual({
      v: SHARE_FORMAT_VERSION,
      bpm: 120,
      channels: [
        {
          pulses: 1,
          steps: 8,
          offset: 0,
          sample: "/samples/brazilian-percussion/agogo1.wav",
        },
        {
          pulses: 3,
          steps: 8,
          offset: 0,
          sample: "/samples/latin-percussion/block2.wav",
        },
      ],
    });
  });

  it("should return null for empty arrays, invalid JSON, or bad sequences", () => {
    expect(parseLegacyGuias("[]")).toBeNull();
    expect(parseLegacyGuias("invalid")).toBeNull();
    expect(
      parseLegacyGuias(
        JSON.stringify([{ sequence: "xyz", tempo: 120, sample: "agogo1" }])
      )
    ).toBeNull();
  });
});

describe("on-read DB migration", () => {
  const v1Row = {
    id: "comp-1",
    slug: "abc12345",
    title: "Legacy",
    user_id: "user-1",
    folder_id: "folder-1",
    bpm: 120,
    is_public: true,
    channels: JSON.stringify([{ pattern: "01001001", sample: SAMPLE }]),
  };

  const expectedChannels = [{ pulses: 3, steps: 8, offset: 1, sample: SAMPLE }];

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should normalize v1 channels in getCompositionBySlug", async () => {
    mockExecuteTakeFirst.mockResolvedValueOnce(v1Row);
    const result = await getCompositionBySlug("abc12345");
    expect(result?.channels).toEqual(expectedChannels);
  });

  it("should normalize v1 channels in getCompositionsByUser", async () => {
    mockExecute.mockResolvedValueOnce([v1Row]);
    const results = await getCompositionsByUser("user-1");
    expect(results[0].channels).toEqual(expectedChannels);
  });

  it("should normalize v1 channels in getCompositionsByFolder", async () => {
    mockExecute.mockResolvedValueOnce([v1Row]);
    const results = await getCompositionsByFolder("folder-1");
    expect(results[0].channels).toEqual(expectedChannels);
  });
});

describe("getAppUrl", () => {
  it("strips trailing slashes from APP_URL", () => {
    const prev = process.env.APP_URL;
    try {
      process.env.APP_URL = "https://polymatic.com.br/";
      expect(getAppUrl()).toBe("https://polymatic.com.br");
      process.env.APP_URL = "https://polymatic.com.br///";
      expect(getAppUrl()).toBe("https://polymatic.com.br");
      delete process.env.APP_URL;
      expect(getAppUrl()).toBe("http://localhost:5173");
    } finally {
      if (prev === undefined) delete process.env.APP_URL;
      else process.env.APP_URL = prev;
    }
  });
});
