import { Link } from "@remix-run/react";
import { ArrowLeftIcon, PencilSquareIcon } from "@heroicons/react/16/solid";
import { MdxRenderer } from "~/components/mdx/MdxRenderer";

interface BlogPostViewProps {
  blog: {
    slug: string;
    title: string;
    is_official: boolean;
    owner_name?: string | null;
  };
  post: {
    id: string;
    slug: string;
    title: string;
    subtitle: string | null;
    content: string;
    published: boolean;
    published_at: string | null;
    created_at: string;
    author_name: string | null;
  };
  canEdit: boolean;
}

export function BlogPostView({ blog, post, canEdit }: BlogPostViewProps) {
  const blogHref = blog.is_official ? "/blog" : `/${blog.slug}`;
  const displayDate = post.published_at || post.created_at;

  return (
    <article className="mx-auto max-w-4xl px-6 py-10">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <Link
          to={blogHref}
          className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white"
        >
          <ArrowLeftIcon className="h-3.5 w-3.5" />
          Voltar para {blog.title}
        </Link>

        {canEdit && (
          <Link
            to={`/blog/studio?blog=${blog.slug}&edit=${post.id}`}
            className="inline-flex items-center gap-1.5 rounded-md border border-zinc-700 bg-zinc-900 px-3 py-1 text-xs text-zinc-200 hover:border-[#cc2c11] hover:text-white"
          >
            <PencilSquareIcon className="h-3.5 w-3.5" />
            Editar post
          </Link>
        )}
      </div>

      {!post.published && (
        <div className="mb-6 rounded-lg border border-amber-700/70 bg-amber-950/40 px-4 py-2.5 text-xs text-amber-200">
          Rascunho — este post ainda não está publicado e só é visível para
          autores/administradores.
        </div>
      )}

      <header className="mb-8 border-b border-zinc-800 pb-6">
        <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
          {post.title}
        </h1>
        {post.subtitle && (
          <p className="mt-3 text-lg leading-relaxed text-zinc-400">
            {post.subtitle}
          </p>
        )}
        <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-zinc-500">
          {post.author_name && <span>Por {post.author_name}</span>}
          <span>·</span>
          <time dateTime={displayDate}>
            {new Date(displayDate).toLocaleDateString("pt-BR", {
              day: "2-digit",
              month: "long",
              year: "numeric",
            })}
          </time>
        </div>
      </header>

      <MdxRenderer content={post.content} />
    </article>
  );
}
