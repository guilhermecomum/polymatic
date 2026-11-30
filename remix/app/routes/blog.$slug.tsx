import type { LoaderFunctionArgs, MetaFunction } from "@remix-run/node";
import { json } from "@remix-run/node";
import {
  Link,
  isRouteErrorResponse,
  useLoaderData,
  useRouteError,
} from "@remix-run/react";
import { BlogPostView } from "~/components/BlogPostView";
import {
  canManageBlog,
  getPostBySlugs,
  OFFICIAL_BLOG_SLUG,
  requireBlogAccess,
} from "~/services/blog.server";

export const meta: MetaFunction<typeof loader> = ({ data }) => {
  if (!data) return [{ title: "Post não encontrado - Polymatic" }];
  return [
    { title: `${data.post.title} - ${data.blog.title}` },
    ...(data.post.subtitle
      ? [{ name: "description", content: data.post.subtitle }]
      : []),
  ];
};

export async function loader({ params, request }: LoaderFunctionArgs) {
  const user = await requireBlogAccess(request);
  const slug = params.slug;
  if (!slug) throw new Response("Not Found", { status: 404 });

  const found = await getPostBySlugs(OFFICIAL_BLOG_SLUG, slug, user);
  if (!found) {
    throw new Response("Post não encontrado", { status: 404 });
  }

  return json({
    blog: found.blog,
    post: found.post,
    canEdit: canManageBlog(found.blog, user),
  });
}

export default function OfficialBlogPostPage() {
  const { blog, post, canEdit } = useLoaderData<typeof loader>();
  return <BlogPostView blog={blog} post={post} canEdit={canEdit} />;
}

export function ErrorBoundary() {
  const error = useRouteError();
  const isForbidden = isRouteErrorResponse(error) && error.status === 403;
  const is404 = isRouteErrorResponse(error) && error.status === 404;

  return (
    <div className="mx-auto max-w-lg px-6 py-20 text-center">
      <h1 className="text-2xl font-bold text-white">
        {isForbidden
          ? "Acesso restrito"
          : is404
            ? "Artigo não encontrado"
            : "Erro ao carregar artigo"}
      </h1>
      <Link
        to={isForbidden ? "/" : "/blog"}
        className="mt-6 inline-block rounded-md bg-[#cc2c11] px-4 py-2 text-sm text-white hover:bg-red-700"
      >
        {isForbidden ? "Voltar para o início" : "Voltar para o Blog"}
      </Link>
    </div>
  );
}
