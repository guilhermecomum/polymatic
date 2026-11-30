import { db } from "~/db";
import { OFFICIAL_BLOG_SLUG, slugify } from "~/framework/slug";
import {
  getUser,
  requireAdmin,
  requireUser,
  type AuthUser,
} from "./session.server";

export { OFFICIAL_BLOG_SLUG, slugify };

export function isBlogPublic(): boolean {
  return process.env.BLOG_PUBLIC?.trim().toLowerCase() === "true";
}

export function canAccessBlog(user: AuthUser | null): boolean {
  return isBlogPublic() || Boolean(user?.is_admin);
}

export async function requireBlogAccess(
  request: Request
): Promise<AuthUser | null> {
  if (isBlogPublic()) {
    return getUser(request);
  }
  return requireAdmin(request);
}

export async function requireBlogStudioAccess(
  request: Request
): Promise<AuthUser> {
  if (isBlogPublic()) {
    return requireUser(request);
  }
  return requireAdmin(request);
}

export const RESERVED_BLOG_SLUGS = new Set([
  "blog",
  "blogs",
  "mapa",
  "map",
  "dashboard",
  "login",
  "signup",
  "logout",
  "guia",
  "guias",
  "admin",
  "studio",
  "editor",
  "api",
  "assets",
  "samples",
  "public",
  "settings",
  "profile",
  "user",
  "users",
  "about",
  "docs",
  "aulas",
  "estudos",
  "drum-machine",
  "sequencer",
  "teste",
  "robots.txt",
  "favicon.ico",
]);

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function validateBlogSlug(
  raw: unknown
): { ok: true; slug: string } | { ok: false; error: string } {
  const slug = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  if (slug.length < 3 || slug.length > 50 || !SLUG_REGEX.test(slug)) {
    return {
      ok: false,
      error:
        "Slug do blog deve ter entre 3 e 50 caracteres (apenas letras minúsculas, números e hífens).",
    };
  }
  if (RESERVED_BLOG_SLUGS.has(slug)) {
    return { ok: false, error: `O endereço "/${slug}" é reservado.` };
  }
  return { ok: true, slug };
}

export function validatePostInput(raw: {
  title: unknown;
  slug?: unknown;
  subtitle?: unknown;
  content: unknown;
  published?: unknown;
}):
  | {
      ok: true;
      data: {
        title: string;
        slug: string;
        subtitle: string | null;
        content: string;
        published: boolean;
      };
    }
  | { ok: false; error: string } {
  const title = typeof raw.title === "string" ? raw.title.trim() : "";
  if (!title || title.length > 255) {
    return { ok: false, error: "Título é obrigatório (máx. 255 caracteres)." };
  }

  const rawSlug =
    typeof raw.slug === "string" && raw.slug.trim()
      ? raw.slug.trim().toLowerCase()
      : slugify(title);

  if (
    !rawSlug ||
    rawSlug.length > 180 ||
    !SLUG_REGEX.test(rawSlug) ||
    rawSlug === "studio"
  ) {
    return {
      ok: false,
      error:
        "Slug do post inválido (use apenas letras minúsculas, números e hífens).",
    };
  }

  const content = typeof raw.content === "string" ? raw.content.trim() : "";
  if (!content) {
    return { ok: false, error: "Conteúdo MDX é obrigatório." };
  }

  const subtitle =
    typeof raw.subtitle === "string" && raw.subtitle.trim()
      ? raw.subtitle.trim()
      : null;

  const published =
    raw.published === true || raw.published === "on" || raw.published === "true";

  return {
    ok: true,
    data: { title, slug: rawSlug, subtitle, content, published },
  };
}

export function canManageBlog(
  blog: { user_id: string | null; is_official: boolean },
  user: AuthUser | null
): boolean {
  if (!user) return false;
  if (blog.is_official) return user.is_admin;
  return blog.user_id === user.id || user.is_admin;
}

export async function ensureOfficialBlog() {
  const existing = await db
    .selectFrom("blogs")
    .selectAll()
    .where("slug", "=", OFFICIAL_BLOG_SLUG)
    .executeTakeFirst();

  if (existing) return existing;

  const id = "official-polymatic-blog";
  await db
    .insertInto("blogs")
    .values({
      id,
      slug: OFFICIAL_BLOG_SLUG,
      title: "Blog Oficial do Polymatic",
      description:
        "Estudos interativos, artigos e aulas sobre ritmos euclidianos, polirritmia e geometria musical.",
      user_id: null,
      is_official: true,
    })
    .onConflict((oc) => oc.column("slug").doNothing())
    .execute();

  return db
    .selectFrom("blogs")
    .selectAll()
    .where("slug", "=", OFFICIAL_BLOG_SLUG)
    .executeTakeFirstOrThrow();
}

export async function getBlogBySlug(slug: string) {
  return db
    .selectFrom("blogs")
    .leftJoin("users", "users.id", "blogs.user_id")
    .select([
      "blogs.id",
      "blogs.slug",
      "blogs.title",
      "blogs.description",
      "blogs.user_id",
      "blogs.is_official",
      "blogs.created_at",
      "users.name as owner_name",
    ])
    .where("blogs.slug", "=", slug.trim().toLowerCase())
    .executeTakeFirst();
}

export async function getUserBlog(userId: string) {
  return db
    .selectFrom("blogs")
    .selectAll()
    .where("user_id", "=", userId)
    .where("is_official", "=", false)
    .executeTakeFirst();
}

export async function listCommunityBlogs() {
  const blogs = await db
    .selectFrom("blogs")
    .leftJoin("users", "users.id", "blogs.user_id")
    .select([
      "blogs.id",
      "blogs.slug",
      "blogs.title",
      "blogs.description",
      "users.name as owner_name",
    ])
    .where("blogs.is_official", "=", false)
    .orderBy("blogs.created_at", "desc")
    .execute();

  if (blogs.length === 0) return [];

  const publishedCounts = await db
    .selectFrom("blog_posts")
    .select(["blog_id"])
    .where("published", "=", true)
    .execute();

  const countByBlog = new Map<string, number>();
  for (const row of publishedCounts) {
    countByBlog.set(row.blog_id, (countByBlog.get(row.blog_id) ?? 0) + 1);
  }

  return blogs
    .map((b) => ({
      ...b,
      publishedCount: countByBlog.get(b.id) ?? 0,
    }))
    .filter((b) => b.publishedCount > 0);
}

export async function createUserBlog(
  userId: string,
  input: { slug: string; title: string; description: string | null }
): Promise<{ ok: true; id: string; slug: string } | { ok: false; error: string }> {
  const existingForUser = await getUserBlog(userId);
  if (existingForUser) {
    return { ok: false, error: "Você já possui um blog cadastrado." };
  }

  const slugTaken = await db
    .selectFrom("blogs")
    .select("id")
    .where("slug", "=", input.slug)
    .executeTakeFirst();

  if (slugTaken) {
    return { ok: false, error: `O endereço "/${input.slug}" já está em uso.` };
  }

  const id = crypto.randomUUID() as string;
  await db
    .insertInto("blogs")
    .values({
      id,
      slug: input.slug,
      title: input.title,
      description: input.description,
      user_id: userId,
      is_official: false,
    })
    .execute();

  return { ok: true, id, slug: input.slug };
}

export async function updateBlogMeta(
  blogId: string,
  input: { title: string; description: string | null }
) {
  await db
    .updateTable("blogs")
    .set({
      title: input.title,
      description: input.description,
      updated_at: new Date(),
    })
    .where("id", "=", blogId)
    .execute();
}

export async function getPostsByBlogId(
  blogId: string,
  options?: { includeDrafts?: boolean }
) {
  let query = db
    .selectFrom("blog_posts")
    .leftJoin("users", "users.id", "blog_posts.author_id")
    .select([
      "blog_posts.id",
      "blog_posts.blog_id",
      "blog_posts.slug",
      "blog_posts.title",
      "blog_posts.subtitle",
      "blog_posts.content",
      "blog_posts.published",
      "blog_posts.published_at",
      "blog_posts.created_at",
      "blog_posts.updated_at",
      "users.name as author_name",
    ])
    .where("blog_posts.blog_id", "=", blogId);

  if (!options?.includeDrafts) {
    query = query.where("blog_posts.published", "=", true);
  }

  return query
    .orderBy("blog_posts.published_at", "desc")
    .orderBy("blog_posts.created_at", "desc")
    .execute();
}

export async function getPostBySlugs(
  blogSlug: string,
  postSlug: string,
  viewer: AuthUser | null
) {
  const blog = await getBlogBySlug(blogSlug);
  if (!blog) return null;

  const post = await db
    .selectFrom("blog_posts")
    .leftJoin("users", "users.id", "blog_posts.author_id")
    .select([
      "blog_posts.id",
      "blog_posts.blog_id",
      "blog_posts.author_id",
      "blog_posts.slug",
      "blog_posts.title",
      "blog_posts.subtitle",
      "blog_posts.content",
      "blog_posts.published",
      "blog_posts.published_at",
      "blog_posts.created_at",
      "blog_posts.updated_at",
      "users.name as author_name",
    ])
    .where("blog_posts.blog_id", "=", blog.id)
    .where("blog_posts.slug", "=", postSlug.trim().toLowerCase())
    .executeTakeFirst();

  if (!post) return null;
  if (!post.published && !canManageBlog(blog, viewer)) {
    return null;
  }

  return { blog, post };
}

export async function createBlogPost(
  blogId: string,
  authorId: string,
  data: {
    title: string;
    slug: string;
    subtitle: string | null;
    content: string;
    published: boolean;
  }
): Promise<{ ok: true; id: string; slug: string } | { ok: false; error: string }> {
  const duplicate = await db
    .selectFrom("blog_posts")
    .select("id")
    .where("blog_id", "=", blogId)
    .where("slug", "=", data.slug)
    .executeTakeFirst();

  if (duplicate) {
    return {
      ok: false,
      error: `Já existe um post com o slug "${data.slug}" neste blog.`,
    };
  }

  const id = crypto.randomUUID() as string;
  const now = new Date();

  await db
    .insertInto("blog_posts")
    .values({
      id,
      blog_id: blogId,
      author_id: authorId,
      slug: data.slug,
      title: data.title,
      subtitle: data.subtitle,
      content: data.content,
      published: data.published,
      published_at: data.published ? now : null,
    })
    .execute();

  return { ok: true, id, slug: data.slug };
}

export async function updateBlogPost(
  postId: string,
  blogId: string,
  data: {
    title: string;
    slug: string;
    subtitle: string | null;
    content: string;
    published: boolean;
  }
): Promise<{ ok: true } | { ok: false; error: string }> {
  const existing = await db
    .selectFrom("blog_posts")
    .select(["id", "published_at"])
    .where("id", "=", postId)
    .where("blog_id", "=", blogId)
    .executeTakeFirst();

  if (!existing) {
    return { ok: false, error: "Post não encontrado." };
  }

  const duplicate = await db
    .selectFrom("blog_posts")
    .select("id")
    .where("blog_id", "=", blogId)
    .where("slug", "=", data.slug)
    .where("id", "!=", postId)
    .executeTakeFirst();

  if (duplicate) {
    return {
      ok: false,
      error: `Já existe outro post com o slug "${data.slug}" neste blog.`,
    };
  }

  await db
    .updateTable("blog_posts")
    .set({
      title: data.title,
      slug: data.slug,
      subtitle: data.subtitle,
      content: data.content,
      published: data.published,
      published_at: data.published ? existing.published_at ?? new Date() : null,
      updated_at: new Date(),
    })
    .where("id", "=", postId)
    .where("blog_id", "=", blogId)
    .execute();

  return { ok: true };
}

export async function deleteBlogPost(postId: string, blogId: string) {
  const result = await db
    .deleteFrom("blog_posts")
    .where("id", "=", postId)
    .where("blog_id", "=", blogId)
    .executeTakeFirst();

  return Number(result.numDeletedRows) > 0;
}
