import { describe, it, expect, vi, afterEach } from "vitest";

vi.mock("~/db", () => ({ db: {} }));
process.env.SESSION_SECRET = "test-secret";

import {
  canAccessBlog,
  canManageBlog,
  isBlogPublic,
  slugify,
  validateBlogSlug,
  validatePostInput,
} from "../blog.server";
import {
  getBjorklundSteps,
  getIntervalVector,
  toBoxNotation,
} from "~/framework/patterns";
import {
  extractSafeJsxProps,
  isSafeUrl,
  parseMdxAst,
} from "~/components/mdx/MdxRenderer";

describe("blog slug & post validation", () => {
  it("slugifies accented titles cleanly", () => {
    expect(slugify("O Algoritmo de Euclides & Ritmos!")).toBe(
      "o-algoritmo-de-euclides-ritmos"
    );
  });

  it("rejects reserved top-level routes and invalid blog slugs", () => {
    for (const reserved of ["blog", "mapa", "dashboard", "login", "guias", "admin"]) {
      expect(validateBlogSlug(reserved).ok).toBe(false);
    }
    expect(validateBlogSlug("ab").ok).toBe(false);
    expect(validateBlogSlug("bad slug!").ok).toBe(false);
    expect(validateBlogSlug("guilherme-ritmos")).toEqual({
      ok: true,
      slug: "guilherme-ritmos",
    });
  });

  it("validates post inputs and auto-generates slug from title", () => {
    const res = validatePostInput({
      title: "Meu Estudo de Tresillo",
      content: "## Olá\n<RhythmPlayer pulses={3} steps={8} />",
      published: "on",
    });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.slug).toBe("meu-estudo-de-tresillo");
      expect(res.data.published).toBe(true);
    }

    expect(
      validatePostInput({ title: "Studio", slug: "studio", content: "oi" }).ok
    ).toBe(false);
    expect(validatePostInput({ title: "", content: "oi" }).ok).toBe(false);
  });

  it("enforces official vs personal blog permissions", () => {
    const admin = {
      id: "u-admin",
      email: "a@b.com",
      name: "Admin",
      is_admin: true,
      is_cartographer: false,
    };
    const owner = {
      id: "u-1",
      email: "u@b.com",
      name: "Owner",
      is_admin: false,
      is_cartographer: false,
    };
    const other = {
      id: "u-2",
      email: "o@b.com",
      name: "Other",
      is_admin: false,
      is_cartographer: false,
    };

    const official = { user_id: null, is_official: true };
    const personal = { user_id: "u-1", is_official: false };

    expect(canManageBlog(official, admin)).toBe(true);
    expect(canManageBlog(official, owner)).toBe(false);
    expect(canManageBlog(personal, owner)).toBe(true);
    expect(canManageBlog(personal, other)).toBe(false);
    expect(canManageBlog(personal, admin)).toBe(true);
    expect(canManageBlog(personal, null)).toBe(false);
  });

  describe("BLOG_PUBLIC env flag", () => {
    afterEach(() => {
      delete process.env.BLOG_PUBLIC;
    });

    it("defaults to admin-only when unset or false", () => {
      const admin = {
        id: "a",
        email: "a@b.com",
        name: "Admin",
        is_admin: true,
        is_cartographer: false,
      };
      const regular = {
        id: "u",
        email: "u@b.com",
        name: "User",
        is_admin: false,
        is_cartographer: false,
      };

      expect(isBlogPublic()).toBe(false);
      expect(canAccessBlog(null)).toBe(false);
      expect(canAccessBlog(regular)).toBe(false);
      expect(canAccessBlog(admin)).toBe(true);

      process.env.BLOG_PUBLIC = "false";
      expect(isBlogPublic()).toBe(false);
      expect(canAccessBlog(regular)).toBe(false);
    });

    it("opens blog access to everyone when BLOG_PUBLIC=true", () => {
      process.env.BLOG_PUBLIC = "true";
      expect(isBlogPublic()).toBe(true);
      expect(canAccessBlog(null)).toBe(true);
    });
  });
});

describe("Toussaint / Bjorklund pattern helpers", () => {
  it("computes interval vectors and box notation", () => {
    expect(getIntervalVector([1, 0, 0, 1, 0, 0, 1, 0])).toEqual([3, 3, 2]);
    expect(getIntervalVector([1, 0, 1, 1, 0, 1, 1, 0])).toEqual([2, 1, 2, 1, 2]);
    expect(toBoxNotation([1, 0, 0, 1, 0, 0, 1, 0])).toBe("[x . . x . . x .]");
  });

  it("traces Bjorklund steps matching Toussaint Section 2 for E(5, 13)", () => {
    const steps = getBjorklundSteps(5, 13);
    expect(steps[0].join("")).toBe("1111100000000");
    expect(steps[steps.length - 1]).toEqual(["10010", "10010", "100"]);
    expect(steps[steps.length - 1].join("")).toBe("1001010010100");
  });
});

describe("Safe MDX parser", () => {
  it("parses literal JSX props for RhythmPlayer while ignoring JS expressions", () => {
    const ast = parseMdxAst(
      `<RhythmPlayer pulses={3} steps={8} label="Tresillo" showIntervals badProp={window.alert(1)} />`
    );
    const jsxNode = ast.children?.[0];
    expect(jsxNode?.type).toBe("mdxJsxFlowElement");
    expect(jsxNode?.name).toBe("RhythmPlayer");

    const props = extractSafeJsxProps(jsxNode?.attributes);
    expect(props).toEqual({
      pulses: 3,
      steps: 8,
      label: "Tresillo",
      showIntervals: true,
    });
    expect(props.badProp).toBeUndefined();
  });

  it("blocks unsafe link protocols", () => {
    expect(isSafeUrl("https://polymatic.app")).toBe(true);
    expect(isSafeUrl("/blog")).toBe(true);
    expect(isSafeUrl("#secao")).toBe(true);
    expect(isSafeUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeUrl("//evil.example")).toBe(false);
  });
});
