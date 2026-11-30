import type {
  ActionFunctionArgs,
  LoaderFunctionArgs,
  MetaFunction,
} from "@remix-run/node";
import { json } from "@remix-run/node";
import {
  Form,
  Link,
  isRouteErrorResponse,
  useActionData,
  useLoaderData,
  useNavigation,
  useRouteError,
  useSearchParams,
} from "@remix-run/react";
import { useEffect, useState } from "react";
import {
  PlusIcon,
  TrashIcon,
  PencilIcon,
  ArrowTopRightOnSquareIcon,
  EyeIcon,
} from "@heroicons/react/16/solid";
import { Button } from "~/components/button";
import { MdxRenderer } from "~/components/mdx/MdxRenderer";
import { OFFICIAL_BLOG_SLUG, slugify } from "~/framework/slug";
import {
  canManageBlog,
  createBlogPost,
  createUserBlog,
  deleteBlogPost,
  ensureOfficialBlog,
  getBlogBySlug,
  getPostsByBlogId,
  getUserBlog,
  requireBlogStudioAccess,
  updateBlogMeta,
  updateBlogPost,
  validateBlogSlug,
  validatePostInput,
} from "~/services/blog.server";

export const meta: MetaFunction = () => {
  return [{ title: "Estúdio MDX - Polymatic" }];
};

export async function loader({ request }: LoaderFunctionArgs) {
  const user = await requireBlogStudioAccess(request);
  const url = new URL(request.url);
  const requestedBlogSlug = url.searchParams.get("blog");

  const [officialBlog, personalBlog] = await Promise.all([
    user.is_admin ? ensureOfficialBlog() : Promise.resolve(null),
    getUserBlog(user.id),
  ]);

  const manageableBlogs = [
    ...(officialBlog ? [officialBlog] : []),
    ...(personalBlog ? [personalBlog] : []),
  ];

  const activeBlog =
    manageableBlogs.find((b) => b.slug === requestedBlogSlug) ??
    manageableBlogs[0] ??
    null;

  const posts = activeBlog
    ? await getPostsByBlogId(activeBlog.id, { includeDrafts: true })
    : [];

  return json({
    user,
    officialBlog,
    personalBlog,
    activeBlog,
    posts,
  });
}

export async function action({ request }: ActionFunctionArgs) {
  const user = await requireBlogStudioAccess(request);
  const formData = await request.formData();
  const intent = formData.get("intent");

  if (intent === "createBlog") {
    const slugCheck = validateBlogSlug(formData.get("slug"));
    if (!slugCheck.ok) {
      return json(
        { error: slugCheck.error, success: null, completedIntent: null },
        { status: 400 }
      );
    }

    const title = String(formData.get("title") ?? "").trim();
    if (!title || title.length > 255) {
      return json(
        {
          error: "Nome do blog é obrigatório (máx. 255 caracteres).",
          success: null,
          completedIntent: null,
        },
        { status: 400 }
      );
    }

    const description =
      String(formData.get("description") ?? "").trim() || null;

    const created = await createUserBlog(user.id, {
      slug: slugCheck.slug,
      title,
      description,
    });

    if (!created.ok) {
      return json(
        { error: created.error, success: null, completedIntent: null },
        { status: 400 }
      );
    }

    return json({
      error: null,
      success: `Blog criado em /${created.slug}!`,
      completedIntent: "createBlog",
    });
  }

  if (intent === "updateBlogMeta") {
    const blogSlug = String(formData.get("blogSlug") ?? "");
    const blog = await getBlogBySlug(blogSlug);
    if (!blog || !canManageBlog(blog, user)) {
      return json(
        { error: "Sem permissão neste blog.", success: null, completedIntent: null },
        { status: 403 }
      );
    }

    const title = String(formData.get("title") ?? "").trim();
    const description =
      String(formData.get("description") ?? "").trim() || null;
    if (!title || title.length > 255) {
      return json(
        {
          error: "Nome do blog é obrigatório.",
          success: null,
          completedIntent: null,
        },
        { status: 400 }
      );
    }

    await updateBlogMeta(blog.id, { title, description });
    return json({
      error: null,
      success: "Informações do blog atualizadas.",
      completedIntent: "updateBlogMeta",
    });
  }

  if (intent === "createPost" || intent === "updatePost") {
    const blogSlug = String(formData.get("blogSlug") ?? "");
    const blog = await getBlogBySlug(blogSlug);
    if (!blog || !canManageBlog(blog, user)) {
      return json(
        { error: "Sem permissão neste blog.", success: null, completedIntent: null },
        { status: 403 }
      );
    }

    const validated = validatePostInput({
      title: formData.get("title"),
      slug: formData.get("slug"),
      subtitle: formData.get("subtitle"),
      content: formData.get("content"),
      published: formData.get("published"),
    });

    if (!validated.ok) {
      return json(
        { error: validated.error, success: null, completedIntent: null },
        { status: 400 }
      );
    }

    if (intent === "createPost") {
      const result = await createBlogPost(blog.id, user.id, validated.data);
      if (!result.ok) {
        return json(
          { error: result.error, success: null, completedIntent: null },
          { status: 400 }
        );
      }
      return json({
        error: null,
        success: "Post criado com sucesso.",
        completedIntent: "createPost",
      });
    }

    const postId = String(formData.get("postId") ?? "");
    const result = await updateBlogPost(postId, blog.id, validated.data);
    if (!result.ok) {
      return json(
        { error: result.error, success: null, completedIntent: null },
        { status: 400 }
      );
    }

    return json({
      error: null,
      success: "Post atualizado.",
      completedIntent: "updatePost",
    });
  }

  if (intent === "deletePost") {
    const blogSlug = String(formData.get("blogSlug") ?? "");
    const postId = String(formData.get("postId") ?? "");
    const blog = await getBlogBySlug(blogSlug);
    if (!blog || !canManageBlog(blog, user)) {
      return json(
        { error: "Sem permissão neste blog.", success: null, completedIntent: null },
        { status: 403 }
      );
    }

    await deleteBlogPost(postId, blog.id);
    return json({
      error: null,
      success: "Post removido.",
      completedIntent: "deletePost",
    });
  }

  return json(
    { error: "Ação desconhecida.", success: null, completedIntent: null },
    { status: 400 }
  );
}

const SNIPPETS: Array<{ label: string; code: string }> = [
  {
    label: "+ RhythmPlayer",
    code: `\n<RhythmPlayer pulses={3} steps={8} bpm={120} sample="claves" label="Tresillo (Cuba)" />\n`,
  },
  {
    label: "+ BjorklundStepper",
    code: `\n<BjorklundStepper pulses={5} steps={13} bpm={120} sample="claves" />\n`,
  },
  {
    label: "+ PolyrhythmPlayer",
    code: `\n<PolyrhythmPlayer label="Tresillo + Cinquillo" bpm={120} channels='[{"pulses":3,"steps":8,"sample":"claves","label":"Tresillo"},{"pulses":5,"steps":8,"sample":"agogo1","label":"Cinquillo"}]' />\n`,
  },
  {
    label: "+ RhythmRow",
    code: `\n<RhythmRow>\n  <RhythmPlayer pulses={3} steps={8} sample="claves" label="E(3,8) Tresillo" />\n  <RhythmPlayer pulses={5} steps={8} sample="agogo1" label="E(5,8) Cinquillo" />\n</RhythmRow>\n`,
  },
  {
    label: "+ Callout",
    code: `\n<Callout title="Nota">\n  Escreva uma observação ou conceito importante aqui.\n</Callout>\n`,
  },
];

const DEFAULT_CONTENT = `## Introdução

Escreva seu estudo ou aula usando **Markdown** e componentes interativos do Polymatic:

<RhythmPlayer pulses={3} steps={8} bpm={120} sample="claves" label="Tresillo" />
`;

export default function BlogStudioPage() {
  const { user, officialBlog, personalBlog, activeBlog, posts } =
    useLoaderData<typeof loader>();
  const actionData = useActionData<typeof action>();
  const navigation = useNavigation();
  const [searchParams, setSearchParams] = useSearchParams();
  const isSubmitting = navigation.state === "submitting";

  const editParam = searchParams.get("edit");
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [subtitle, setSubtitle] = useState("");
  const [content, setContent] = useState(DEFAULT_CONTENT);
  const [published, setPublished] = useState(true);
  const [showPreview, setShowPreview] = useState(true);

  const resetPostForm = () => {
    setEditingPostId(null);
    setTitle("");
    setSlug("");
    setSlugTouched(false);
    setSubtitle("");
    setContent(DEFAULT_CONTENT);
    setPublished(true);
  };

  const startEditingPost = (post: (typeof posts)[number]) => {
    setEditingPostId(post.id);
    setTitle(post.title);
    setSlug(post.slug);
    setSlugTouched(true);
    setSubtitle(post.subtitle ?? "");
    setContent(post.content);
    setPublished(post.published);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  useEffect(() => {
    if (editParam) {
      const target = posts.find((p) => p.id === editParam);
      if (target) {
        startEditingPost(target);
      }
    }
  }, [editParam]);

  useEffect(() => {
    if (
      actionData?.completedIntent === "createPost" ||
      actionData?.completedIntent === "updatePost"
    ) {
      resetPostForm();
      if (searchParams.has("edit")) {
        const next = new URLSearchParams(searchParams);
        next.delete("edit");
        setSearchParams(next, { replace: true });
      }
    }
  }, [actionData]);

  const handleTitleChange = (val: string) => {
    setTitle(val);
    if (!slugTouched) {
      setSlug(slugify(val));
    }
  };

  const insertSnippet = (code: string) => {
    setContent((prev) => `${prev}${code}`);
  };

  const activeBlogUrl = activeBlog
    ? activeBlog.is_official
      ? "/blog"
      : `/${activeBlog.slug}`
    : "/blog";

  return (
    <div className="mx-auto max-w-7xl px-6 py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800 pb-5">
        <div>
          <h1 className="text-2xl font-bold text-white">Estúdio MDX</h1>
          <p className="mt-1 text-xs text-zinc-400">
            Crie documentos, aulas e tutoriais interativos com exemplos
            executáveis no navegador.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {user.is_admin && officialBlog && (
            <Link
              to={`/blog/studio?blog=${OFFICIAL_BLOG_SLUG}`}
              className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                activeBlog?.slug === OFFICIAL_BLOG_SLUG
                  ? "bg-[#cc2c11] text-white"
                  : "border border-zinc-700 text-zinc-300 hover:border-zinc-500"
              }`}
            >
              Blog Oficial (/blog)
            </Link>
          )}
          {personalBlog && (
            <Link
              to={`/blog/studio?blog=${personalBlog.slug}`}
              className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                activeBlog?.slug === personalBlog.slug
                  ? "bg-[#cc2c11] text-white"
                  : "border border-zinc-700 text-zinc-300 hover:border-zinc-500"
              }`}
            >
              Meu Blog (/{personalBlog.slug})
            </Link>
          )}
          {activeBlog && (
            <Link
              to={activeBlogUrl}
              className="inline-flex items-center gap-1 rounded-md border border-zinc-700 px-3 py-1.5 text-xs text-zinc-300 hover:border-zinc-500 hover:text-white"
            >
              Ver blog
              <ArrowTopRightOnSquareIcon className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
      </div>

      {actionData?.error && (
        <div className="mb-4 rounded-lg border border-red-800 bg-red-950/70 px-4 py-3 text-sm text-red-200">
          {actionData.error}
        </div>
      )}

      {actionData?.success && (
        <div className="mb-4 rounded-lg border border-emerald-800 bg-emerald-950/70 px-4 py-3 text-sm text-emerald-200">
          {actionData.success}
        </div>
      )}

      {/* Personal blog creation card if the user doesn't own one yet */}
      {!personalBlog && (
        <Form
          method="post"
          className="mb-8 rounded-xl border border-zinc-800 bg-zinc-950 p-6"
        >
          <input type="hidden" name="intent" value="createBlog" />
          <h2 className="text-lg font-semibold text-white">
            Criar seu blog pessoal
          </h2>
          <p className="mt-1 text-xs text-zinc-400">
            Escolha um endereço exclusivo (ex.:{" "}
            <code className="text-red-400">/seu-nome</code>) para publicar seus
            próprios estudos e aulas.
          </p>

          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-zinc-400">
                Endereço (slug) *
              </label>
              <div className="mt-1 flex items-center rounded-md border border-zinc-700 bg-zinc-900">
                <span className="pl-3 text-sm text-zinc-500">/</span>
                <input
                  name="slug"
                  type="text"
                  required
                  placeholder="meu-blog"
                  className="w-full bg-transparent px-1 py-2 font-mono text-sm text-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-400">
                Título do blog *
              </label>
              <input
                name="title"
                type="text"
                required
                placeholder="Caderno de Ritmos"
                className="mt-1 w-full rounded-md border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-white focus:border-[#cc2c11] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-400">
                Descrição (opcional)
              </label>
              <input
                name="description"
                type="text"
                placeholder="Anotações sobre polirritmia..."
                className="mt-1 w-full rounded-md border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-white focus:border-[#cc2c11] focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-4 flex justify-end">
            <Button
              type="submit"
              disabled={isSubmitting}
              className="rounded-md px-4 py-2 text-sm font-medium"
            >
              Criar blog
            </Button>
          </div>
        </Form>
      )}

      {/* MDX Post Editor for activeBlog */}
      {activeBlog && (
        <div className="space-y-10">
          <Form
            method="post"
            className="rounded-xl border border-zinc-800 bg-zinc-950 p-6"
          >
            <input
              type="hidden"
              name="intent"
              value={editingPostId ? "updatePost" : "createPost"}
            />
            <input type="hidden" name="blogSlug" value={activeBlog.slug} />
            {editingPostId && (
              <input type="hidden" name="postId" value={editingPostId} />
            )}

            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-semibold text-white">
                  {editingPostId ? "Editar post" : "Novo post"} em{" "}
                  <span className="text-red-400">{activeBlog.title}</span>
                </h2>
                <p className="font-mono text-xs text-zinc-500">
                  {activeBlogUrl}/{slug || "slug-do-post"}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setShowPreview((p) => !p)}
                  className="inline-flex items-center gap-1 rounded border border-zinc-700 px-2.5 py-1 text-xs text-zinc-300 hover:border-zinc-500"
                >
                  <EyeIcon className="h-3.5 w-3.5" />
                  {showPreview ? "Ocultar preview" : "Mostrar preview"}
                </button>
                {editingPostId && (
                  <button
                    type="button"
                    onClick={resetPostForm}
                    className="text-xs text-zinc-400 hover:text-white"
                  >
                    Cancelar edição
                  </button>
                )}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-zinc-400">
                  Título *
                </label>
                <input
                  name="title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => handleTitleChange(e.target.value)}
                  placeholder="Ex.: O Algoritmo de Euclides e os Ritmos Tradicionais"
                  className="mt-1 w-full rounded-md border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-white focus:border-[#cc2c11] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-400">
                  Slug da URL *
                </label>
                <input
                  name="slug"
                  type="text"
                  required
                  value={slug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    setSlug(e.target.value);
                  }}
                  placeholder="meu-artigo-interativo"
                  className="mt-1 w-full rounded-md border border-zinc-700 bg-zinc-900 px-3 py-2 font-mono text-sm text-white focus:border-[#cc2c11] focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-zinc-400">
                  Subtítulo / resumo (opcional)
                </label>
                <input
                  name="subtitle"
                  type="text"
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  placeholder="Uma breve introdução exibida na listagem e no topo do artigo..."
                  className="mt-1 w-full rounded-md border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-white focus:border-[#cc2c11] focus:outline-none"
                />
              </div>
            </div>

            {/* MDX Snippet Toolbar */}
            <div className="mt-4 flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[11px] font-medium text-zinc-500">
                Inserir componente:
              </span>
              {SNIPPETS.map((s) => (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => insertSnippet(s.code)}
                  className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 font-mono text-[11px] text-zinc-200 hover:border-[#cc2c11] hover:text-white"
                >
                  {s.label}
                </button>
              ))}
            </div>

            {/* Split Editor / Live Preview */}
            <div
              className={`mt-3 grid gap-6 ${
                showPreview ? "lg:grid-cols-2" : "grid-cols-1"
              }`}
            >
              <div>
                <label className="block text-xs font-medium text-zinc-400">
                  Conteúdo MDX *
                </label>
                <textarea
                  name="content"
                  required
                  rows={22}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-900 p-3 font-mono text-xs leading-relaxed text-zinc-100 focus:border-[#cc2c11] focus:outline-none"
                />
              </div>

              {showPreview && (
                <div>
                  <span className="block text-xs font-medium text-zinc-400">
                    Preview ao vivo (interativo)
                  </span>
                  <div className="mt-1 max-h-[540px] overflow-y-auto rounded-lg border border-zinc-800 bg-black p-5">
                    <MdxRenderer content={content} />
                  </div>
                </div>
              )}
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-zinc-800 pt-4">
              <label className="inline-flex items-center gap-2 text-sm text-zinc-200">
                <input
                  type="checkbox"
                  name="published"
                  checked={published}
                  onChange={(e) => setPublished(e.target.checked)}
                  className="h-4 w-4 rounded border-zinc-600 bg-zinc-900 accent-[#cc2c11]"
                />
                Publicar imediatamente
              </label>

              <Button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex items-center gap-1.5 rounded-md px-4 py-2 text-sm font-medium"
              >
                <PlusIcon className="h-4 w-4" />
                {editingPostId ? "Salvar alterações" : "Salvar post"}
              </Button>
            </div>
          </Form>

          {/* Existing posts in this blog */}
          <div className="space-y-3">
            <h2 className="text-lg font-semibold text-white">
              Posts em {activeBlog.title} ({posts.length})
            </h2>
            {posts.length === 0 ? (
              <p className="text-sm text-zinc-500">
                Nenhum post criado neste blog ainda.
              </p>
            ) : (
              <div className="divide-y divide-zinc-800 overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950">
                {posts.map((post) => (
                  <div
                    key={post.id}
                    className="flex flex-wrap items-center justify-between gap-4 p-4"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <Link
                          to={`${activeBlogUrl}/${post.slug}`}
                          className="font-medium text-white hover:text-red-400"
                        >
                          {post.title}
                        </Link>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                            post.published
                              ? "bg-emerald-950 text-emerald-300"
                              : "bg-amber-950 text-amber-300"
                          }`}
                        >
                          {post.published ? "Publicado" : "Rascunho"}
                        </span>
                      </div>
                      <p className="font-mono text-xs text-zinc-500">
                        {activeBlogUrl}/{post.slug}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => startEditingPost(post)}
                        className="inline-flex items-center gap-1 rounded-md border border-zinc-700 px-2.5 py-1.5 text-xs text-zinc-200 hover:border-zinc-500"
                      >
                        <PencilIcon className="h-3.5 w-3.5" />
                        Editar
                      </button>

                      <Form
                        method="post"
                        onSubmit={(e) => {
                          if (!confirm(`Remover o post "${post.title}"?`)) {
                            e.preventDefault();
                          }
                        }}
                      >
                        <input type="hidden" name="intent" value="deletePost" />
                        <input
                          type="hidden"
                          name="blogSlug"
                          value={activeBlog.slug}
                        />
                        <input type="hidden" name="postId" value={post.id} />
                        <button
                          type="submit"
                          className="inline-flex items-center gap-1 rounded-md bg-red-900/60 px-2.5 py-1.5 text-xs text-red-200 hover:bg-red-800"
                        >
                          <TrashIcon className="h-3.5 w-3.5" />
                          Remover
                        </button>
                      </Form>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function ErrorBoundary() {
  const error = useRouteError();
  const isForbidden = isRouteErrorResponse(error) && error.status === 403;

  return (
    <div className="mx-auto max-w-lg px-6 py-20 text-center">
      <h1 className="text-2xl font-bold text-white">
        {isForbidden ? "Acesso restrito" : "Erro ao carregar estúdio"}
      </h1>
      <p className="mt-3 text-sm text-zinc-400">
        {isForbidden
          ? "O estúdio de blog está disponível apenas para administradores por enquanto."
          : "Ocorreu um erro inesperado."}
      </p>
      <Link
        to="/"
        className="mt-6 inline-block rounded-md bg-[#cc2c11] px-4 py-2 text-sm text-white hover:bg-red-700"
      >
        Voltar para o início
      </Link>
    </div>
  );
}
