import { describe, it, expect, vi, beforeEach } from "vitest";

const mockExecuteTakeFirst = vi.fn();
const mockTrxSelectExecute = vi.fn();
const mockTrxInsertExecute = vi.fn();

const mockTrx = {
  selectFrom: vi.fn(() => {
    const chain = {
      select: () => chain,
      where: () => chain,
      execute: mockTrxSelectExecute,
    };
    return chain;
  }),
  insertInto: vi.fn(() => {
    const chain = {
      values: () => chain,
      execute: mockTrxInsertExecute,
    };
    return chain;
  }),
};

vi.mock("~/db", () => ({
  db: {
    updateTable: vi.fn(() => {
      const chain = {
        set: () => chain,
        where: () => chain,
        executeTakeFirst: mockExecuteTakeFirst,
      };
      return chain;
    }),
    transaction: vi.fn(() => ({
      execute: (fn: (trx: typeof mockTrx) => unknown) => fn(mockTrx),
    })),
  },
}));

import {
  createMapRoute,
  isValidCoordinate,
  toYoutubeEmbedUrl,
  validateMapEntryInput,
} from "../map.server";

process.env.SESSION_SECRET = "test-secret";
import { isAdminEmail, updateUserRoles } from "../session.server";

describe("isValidCoordinate", () => {
  it("accepts valid latitude/longitude pairs", () => {
    expect(isValidCoordinate(-12.9714, -38.5014)).toBe(true);
    expect(isValidCoordinate(0, 0)).toBe(true);
    expect(isValidCoordinate(90, 180)).toBe(true);
    expect(isValidCoordinate(-90, -180)).toBe(true);
  });

  it("rejects out-of-range or non-finite coordinates", () => {
    expect(isValidCoordinate(91, 0)).toBe(false);
    expect(isValidCoordinate(-91, 0)).toBe(false);
    expect(isValidCoordinate(0, 181)).toBe(false);
    expect(isValidCoordinate(0, -181)).toBe(false);
    expect(isValidCoordinate(Number.NaN, 0)).toBe(false);
    expect(isValidCoordinate(0, Number.POSITIVE_INFINITY)).toBe(false);
  });
});

describe("toYoutubeEmbedUrl", () => {
  it("converts watch, short, shorts, and embed YouTube URLs", () => {
    expect(
      toYoutubeEmbedUrl("https://www.youtube.com/watch?v=oEJtFGdKc5M")
    ).toBe("https://www.youtube.com/embed/oEJtFGdKc5M");
    expect(
      toYoutubeEmbedUrl(
        "https://www.youtube.com/watch?time_continue=64&v=6EYv9-tQdUM&feature=emb_logo"
      )
    ).toBe("https://www.youtube.com/embed/6EYv9-tQdUM");
    expect(toYoutubeEmbedUrl("https://youtu.be/oEJtFGdKc5M")).toBe(
      "https://www.youtube.com/embed/oEJtFGdKc5M"
    );
    expect(toYoutubeEmbedUrl("https://www.youtube.com/embed/oEJtFGdKc5M")).toBe(
      "https://www.youtube.com/embed/oEJtFGdKc5M"
    );
  });

  it("rejects non-YouTube or unsafe URLs", () => {
    expect(toYoutubeEmbedUrl("")).toBeNull();
    expect(toYoutubeEmbedUrl("javascript:alert(1)")).toBeNull();
    expect(toYoutubeEmbedUrl("https://evil.example/watch?v=oEJtFGdKc5M")).toBeNull();
    expect(toYoutubeEmbedUrl("https://www.youtube.com/watch?v=bad/id")).toBeNull();
  });
});

describe("validateMapEntryInput", () => {
  const validBase = {
    name: "Clave do Son",
    country: "Cuba",
    pattern: "1001001000101000",
    latitude: "23.1136",
    longitude: "-82.3666",
    bpm: "120",
    sample: "/samples/claves.wav",
    description: "Clave 3-2",
    youtube_url: "https://www.youtube.com/watch?v=oEJtFGdKc5M",
  };

  it("accepts binary patterns and euclidean inputs", () => {
    const res1 = validateMapEntryInput(validBase);
    expect(res1.ok).toBe(true);
    if (res1.ok) {
      expect(res1.data.pattern).toBe("1001001000101000");
      expect(res1.data.latitude).toBe(23.1136);
      expect(res1.data.longitude).toBe(-82.3666);
    }

    const res2 = validateMapEntryInput({ ...validBase, pattern: "3,8" });
    expect(res2.ok).toBe(true);
    if (res2.ok) {
      expect(res2.data.pattern).toBe("10010010");
    }
  });

  it("falls back to default sample when unknown sample path is provided", () => {
    const res = validateMapEntryInput({ ...validBase, sample: "/etc/passwd" });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.sample).toBe("/samples/brazilian-percussion/agogo1.wav");
    }
  });

  it("rejects invalid pattern, coordinates, bpm, or youtube url", () => {
    expect(
      validateMapEntryInput({ ...validBase, pattern: "not-a-pattern" }).ok
    ).toBe(false);
    expect(
      validateMapEntryInput({ ...validBase, latitude: "120" }).ok
    ).toBe(false);
    expect(
      validateMapEntryInput({ ...validBase, longitude: "200" }).ok
    ).toBe(false);
    expect(validateMapEntryInput({ ...validBase, bpm: "0" }).ok).toBe(false);
    expect(validateMapEntryInput({ ...validBase, bpm: "5001" }).ok).toBe(false);
    expect(
      validateMapEntryInput({
        ...validBase,
        youtube_url: "https://example.com/video",
      }).ok
    ).toBe(false);
  });
});

describe("role management helpers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.ADMIN_EMAIL;
  });

  it("matches ADMIN_EMAIL case-insensitively", () => {
    process.env.ADMIN_EMAIL = "Admin@Polymatic.org ";
    expect(isAdminEmail("admin@polymatic.org")).toBe(true);
    expect(isAdminEmail("other@polymatic.org")).toBe(false);
  });

  it("prevents an admin from removing their own admin role", async () => {
    const res = await updateUserRoles(
      "user-1",
      { is_admin: false, is_cartographer: true },
      "user-1"
    );
    expect(res.ok).toBe(false);
    expect(mockExecuteTakeFirst).not.toHaveBeenCalled();
  });

  it("updates roles for another user", async () => {
    mockExecuteTakeFirst.mockResolvedValueOnce({ numUpdatedRows: BigInt(1) });
    const res = await updateUserRoles(
      "user-2",
      { is_admin: false, is_cartographer: true },
      "user-1"
    );
    expect(res).toEqual({ ok: true });
  });
});

describe("createMapRoute", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects routes with fewer than 2 unique entries before querying DB", async () => {
    const res = await createMapRoute("Curta", null, ["entry-1", "entry-1"], "u1");
    expect(res.ok).toBe(false);
    expect(mockTrxSelectExecute).not.toHaveBeenCalled();
  });

  it("rejects without inserting when fewer than 2 referenced entries exist", async () => {
    mockTrxSelectExecute.mockResolvedValueOnce([{ id: "entry-1" }]);
    const res = await createMapRoute("Quebrada", null, ["entry-1", "deleted-2"], "u1");
    expect(res.ok).toBe(false);
    expect(mockTrxInsertExecute).not.toHaveBeenCalled();
  });

  it("inserts route and valid entries inside a transaction", async () => {
    mockTrxSelectExecute.mockResolvedValueOnce([{ id: "entry-1" }, { id: "entry-2" }]);
    mockTrxInsertExecute.mockResolvedValue(undefined);
    const res = await createMapRoute("Tresillo", "Descrição", ["entry-1", "entry-2"], "u1");
    expect(res.ok).toBe(true);
    expect(mockTrxInsertExecute).toHaveBeenCalledTimes(3); // 1 route + 2 entries
  });
});
