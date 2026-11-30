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
  canAccessBlog,
  canManageBlog,
  getBlogBySlug,
  getPostsByBlogId,
  RESERVED_BLOG_SLUGS,
} from "~/services/blog.server";
import { getUser } from "~/services/session.server";

export const meta: MetaFunction<typeof loader> = ({ data }) => {
  if (!data) return [{ title: "Blog não encontrado - Polymatic" }];
  return [
    { title: `${data.blog.title} - Polymatic` },
    ...(data.blog.description
      ? [{ name: "description", content: data.blog.description }]
      : []),
  ];
};

export async function loader({ params, request }: LoaderFunctionArgs) {
  const blogSlug = params.blogSlug?.toLowerCase();
  if (!blogSlug || RESERVED_BLOG_SLUGS.has(blogSlug)) {
    throw new Response("Not Found", { status: 404 });
  }

  const user = await getUser(request);
  if (!canAccessBlog(user)) {
    throw new Response("Not Found", { status: 404 });
  }

  const blog = await getBlogBySlug(blogSlug);

  if (!blog) {
    throw new Response("Blog não encontrado", { status: 404 });
  }

  const canManage = canManageBlog(blog, user);
  const posts = await getPostsByBlogId(blog.id, { includeDrafts: canManage });

  return json({ blog, posts, canManage });
}

export default function UserBlogIndexPage() {
  const { blog, posts, canManage } = useLoaderData<typeof loader>();

  return (
    <div className="mx-auto max-w-4xl px-6 py-10">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-zinc-800 pb-6">
        <div>
          <p className="font-mono text-xs text-red-400">/{blog.slug}</p>
          <h1 className="mt-1 text-3xl font-bold text-white">{blog.title}</h1>
          {blog.owner_name && (
            <p className="mt-1 text-xs text-zinc-500">Por {blog.owner_name}</p>
          )}
          {blog.description && (
            <p className="mt-2 max-w-2xl text-sm text-zinc-400">
              {blog.description}
            </p>
          )}
        </div>

        {canManage && (
          <Link
            to={`/blog/studio?blog=${blog.slug}`}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#cc2c11] px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
          >
            <PencilSquareIcon className="h-4 w-4" />
            Gerenciar posts
          </Link>
        )}
      </div>

      {posts.length === 0 ? (
        <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-10 text-center text-zinc-500">
          <BookOpenIcon className="mx-auto mb-2 h-8 w-8" />
          <p className="text-sm">Este blog ainda não possui posts publicados.</p>
        </div>
      ) : (
        <div className="grid gap-4">
          {posts.map((post) => (
            <Link
              key={post.id}
              to={`/${blog.slug}/${post.slug}`}
              className="group block rounded-xl border border-zinc-800 bg-zinc-950 p-6 transition hover:border-[#cc2c11]/70"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xl font-semibold text-white group-hover:text-red-400">
                  {post.title}
                </h2>
                {!post.published && (
                  <span className="rounded-full bg-amber-950 px-2.5 py-0.5 text-xs text-amber-300">
                    Rascunho
                  </span>
                )}
              </div>
              {post.subtitle && (
                <p className="mt-2 text-sm text-zinc-400">{post.subtitle}</p>
              )}
              <p className="mt-3 text-xs text-zinc-500">
                {new Date(
                  post.published_at || post.created_at
                ).toLocaleDateString("pt-BR")}
              </p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export function ErrorBoundary() {
  const error = useRouteError();
  const is404 = isRouteErrorResponse(error) && error.status === 404;

  return (
    <div className="mx-auto max-w-lg px-6 py-20 text-center">
      <h1 className="text-2xl font-bold text-white">
        {is404 ? "Página não encontrada" : "Erro ao carregar blog"}
      </h1>
      <Link
        to="/"
        className="mt-6 inline-block rounded-md bg-[#cc2c11] px-4 py-2 text-sm text-white hover:bg-red-700"
      >
        Voltar para o início
      </Link>
    </div>
  );
}
