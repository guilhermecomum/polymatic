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
  canAccessBlog,
  canManageBlog,
  getPostBySlugs,
  RESERVED_BLOG_SLUGS,
} from "~/services/blog.server";
import { getUser } from "~/services/session.server";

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
  const blogSlug = params.blogSlug?.toLowerCase();
  const postSlug = params.postSlug?.toLowerCase();

  if (!blogSlug || !postSlug || RESERVED_BLOG_SLUGS.has(blogSlug)) {
    throw new Response("Not Found", { status: 404 });
  }

  const user = await getUser(request);
  if (!canAccessBlog(user)) {
    throw new Response("Not Found", { status: 404 });
  }

  const found = await getPostBySlugs(blogSlug, postSlug, user);
  if (!found) {
    throw new Response("Post não encontrado", { status: 404 });
  }

  return json({
    blog: found.blog,
    post: found.post,
    canEdit: canManageBlog(found.blog, user),
  });
}

export default function UserBlogPostPage() {
  const { blog, post, canEdit } = useLoaderData<typeof loader>();
  return <BlogPostView blog={blog} post={post} canEdit={canEdit} />;
}

export function ErrorBoundary() {
  const error = useRouteError();
  const is404 = isRouteErrorResponse(error) && error.status === 404;

  return (
    <div className="mx-auto max-w-lg px-6 py-20 text-center">
      <h1 className="text-2xl font-bold text-white">
        {is404 ? "Post não encontrado" : "Erro ao carregar post"}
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
