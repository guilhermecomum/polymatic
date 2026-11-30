import type { LoaderFunctionArgs, MetaFunction } from "@remix-run/node";
import { json } from "@remix-run/node";
import {
  Link,
  isRouteErrorResponse,
  useLoaderData,
  useRouteError,
} from "@remix-run/react";
import { PencilSquareIcon, BookOpenIcon } from "@heroicons/react/16/solid";
import {
  ensureOfficialBlog,
  getPostsByBlogId,
  listCommunityBlogs,
  requireBlogAccess,
} from "~/services/blog.server";

export const meta: MetaFunction = () => {
  return [
    { title: "Blog & Estudos - Polymatic" },
    {
      name: "description",
      content:
        "Artigos interativos, aulas e tutoriais em MDX com visualização circular e áudio no navegador.",
    },
  ];
};

export async function loader({ request }: LoaderFunctionArgs) {
  const user = await requireBlogAccess(request);

  const [officialBlog, communityBlogs] = await Promise.all([
    ensureOfficialBlog(),
    listCommunityBlogs(),
  ]);

  const posts = await getPostsByBlogId(officialBlog.id, {
    includeDrafts: Boolean(user?.is_admin),
  });

  return json({
    blog: officialBlog,
    posts,
    communityBlogs,
    isLoggedIn: Boolean(user),
    isAdmin: Boolean(user?.is_admin),
  });
}

export default function OfficialBlogIndex() {
  const { blog, posts, communityBlogs, isLoggedIn } =
    useLoaderData<typeof loader>();

  return (
    <div className="mx-auto max-w-5xl px-6 py-10">
      <div className="mb-10 flex flex-wrap items-end justify-between gap-4 border-b border-zinc-800 pb-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-red-400">
            Documentos Interativos MDX
          </p>
          <h1 className="mt-1 text-3xl font-bold text-white">{blog.title}</h1>
          {blog.description && (
            <p className="mt-2 max-w-2xl text-sm text-zinc-400">
              {blog.description}
            </p>
          )}
        </div>

        <Link
          to={isLoggedIn ? "/blog/studio" : "/login?redirectTo=/blog/studio"}
          className="inline-flex items-center gap-1.5 rounded-md bg-[#cc2c11] px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
        >
          <PencilSquareIcon className="h-4 w-4" />
          {isLoggedIn ? "Estúdio / Meu Blog" : "Criar meu blog"}
        </Link>
      </div>

      {/* Official Posts */}
      <section>
        <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-zinc-400">
          Publicações Oficiais
        </h2>
        {posts.length === 0 ? (
          <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-10 text-center text-zinc-500">
            <BookOpenIcon className="mx-auto mb-2 h-8 w-8" />
            <p className="text-sm">Nenhum artigo publicado ainda.</p>
          </div>
        ) : (
          <div className="grid gap-4">
            {posts.map((post) => (
              <Link
                key={post.id}
                to={`/blog/${post.slug}`}
                className="group block rounded-xl border border-zinc-800 bg-zinc-950 p-6 transition hover:border-[#cc2c11]/70"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xl font-semibold text-white group-hover:text-red-400">
                    {post.title}
                  </h3>
                  {!post.published && (
                    <span className="rounded-full bg-amber-950 px-2.5 py-0.5 text-xs text-amber-300">
                      Rascunho
                    </span>
                  )}
                </div>
                {post.subtitle && (
                  <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                    {post.subtitle}
                  </p>
                )}
                <div className="mt-4 flex items-center gap-2 text-xs text-zinc-500">
                  {post.author_name && <span>{post.author_name}</span>}
                  <span>·</span>
                  <span>
                    {new Date(
                      post.published_at || post.created_at
                    ).toLocaleDateString("pt-BR")}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Community Blogs */}
      {communityBlogs.length > 0 && (
        <section className="mt-14">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-zinc-400">
            Blogs da Comunidade
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {communityBlogs.map((cb) => (
              <Link
                key={cb.id}
                to={`/${cb.slug}`}
                className="block rounded-xl border border-zinc-800 bg-zinc-950 p-5 transition hover:border-[#cc2c11]/70"
              >
                <p className="font-mono text-xs text-red-400">/{cb.slug}</p>
                <h3 className="mt-1 font-semibold text-white">{cb.title}</h3>
                {cb.description && (
                  <p className="mt-1.5 line-clamp-2 text-xs text-zinc-400">
                    {cb.description}
                  </p>
                )}
                <p className="mt-3 text-[11px] text-zinc-500">
                  {cb.owner_name} · {cb.publishedCount} post(s)
                </p>
              </Link>
            ))}
          </div>
        </section>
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
        {isForbidden ? "Acesso restrito" : "Erro ao carregar o blog"}
      </h1>
      <p className="mt-3 text-sm text-zinc-400">
        {isForbidden
          ? "O blog está disponível apenas para administradores por enquanto."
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
