import { createCookieSessionStorage, redirect } from "@remix-run/node";
import bcrypt from "bcryptjs";
import { sql } from "kysely";
import { db } from "~/db";

const sessionSecret = process.env.SESSION_SECRET;
if (!sessionSecret) {
  throw new Error("SESSION_SECRET must be set");
}

export const sessionStorage = createCookieSessionStorage({
  cookie: {
    name: "__session",
    httpOnly: true,
    maxAge: 60 * 60 * 24 * 30, // 30 days
    path: "/",
    sameSite: "lax",
    secrets: [sessionSecret],
    secure: process.env.NODE_ENV === "production",
  },
});

export async function getSession(request: Request) {
  const cookie = request.headers.get("Cookie");
  return sessionStorage.getSession(cookie);
}

export async function getUserId(request: Request): Promise<string | null> {
  const session = await getSession(request);
  const userId = session.get("userId");
  return userId ?? null;
}

export async function requireUserId(
  request: Request,
  redirectTo: string = new URL(request.url).pathname
): Promise<string> {
  const userId = await getUserId(request);
  if (!userId) {
    const searchParams = new URLSearchParams([["redirectTo", redirectTo]]);
    throw redirect(`/login?${searchParams}`);
  }
  return userId;
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  is_admin: boolean;
  is_cartographer: boolean;
}

export function isAdminEmail(email: string): boolean {
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  return Boolean(adminEmail && email.trim().toLowerCase() === adminEmail);
}

export async function getUser(request: Request): Promise<AuthUser | null> {
  const userId = await getUserId(request);
  if (!userId) return null;

  const user = await db
    .selectFrom("users")
    .select(["id", "email", "name", "is_admin", "is_cartographer"])
    .where("id", "=", userId)
    .executeTakeFirst();

  return user ?? null;
}

export async function requireUser(request: Request): Promise<AuthUser> {
  const userId = await requireUserId(request);

  const user = await db
    .selectFrom("users")
    .select(["id", "email", "name", "is_admin", "is_cartographer"])
    .where("id", "=", userId)
    .executeTakeFirst();

  if (!user) {
    throw await logout(request);
  }

  return user;
}

export async function requireAdmin(request: Request): Promise<AuthUser> {
  const user = await requireUser(request);
  if (!user.is_admin) {
    throw new Response("Acesso negado: apenas administradores.", { status: 403 });
  }
  return user;
}

export async function requireCartographerOrAdmin(
  request: Request
): Promise<AuthUser> {
  const user = await requireUser(request);
  if (!user.is_admin && !user.is_cartographer) {
    throw new Response(
      "Acesso negado: necessário perfil de administrador ou cartógrafo.",
      { status: 403 }
    );
  }
  return user;
}

export async function createUserSession(userId: string, redirectTo: string) {
  const session = await sessionStorage.getSession();
  session.set("userId", userId);
  return redirect(redirectTo, {
    headers: {
      "Set-Cookie": await sessionStorage.commitSession(session),
    },
  });
}

export async function logout(request: Request) {
  const session = await getSession(request);
  return redirect("/", {
    headers: {
      "Set-Cookie": await sessionStorage.destroySession(session),
    },
  });
}

// Password utilities
export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(
  password: string,
  hashedPassword: string
): Promise<boolean> {
  return bcrypt.compare(password, hashedPassword);
}

// User creation
export async function createUser(
  email: string,
  password: string,
  name: string
) {
  const normalizedEmail = email.trim().toLowerCase();
  const hashedPassword = await hashPassword(password);
  const id = crypto.randomUUID() as string;
  const shouldBeAdmin = isAdminEmail(normalizedEmail);

  await db
    .insertInto("users")
    .values({
      id,
      email: normalizedEmail,
      name,
      password: hashedPassword,
      is_admin: shouldBeAdmin,
      is_cartographer: false,
    } as any)
    .execute();

  return {
    id,
    email: normalizedEmail,
    name,
    is_admin: shouldBeAdmin,
    is_cartographer: false,
  };
}

// User lookup (does NOT return password hash)
export async function getUserByEmail(email: string) {
  const normalizedEmail = email.trim().toLowerCase();
  return db
    .selectFrom("users")
    .select(["id", "email", "name", "is_admin", "is_cartographer"])
    .where(sql<boolean>`lower(email) = ${normalizedEmail}`)
    .executeTakeFirst();
}

export async function verifyLogin(email: string, password: string) {
  const normalizedEmail = email.trim().toLowerCase();
  // Select password only here where it's needed for verification
  const user = await db
    .selectFrom("users")
    .select(["id", "email", "name", "password", "is_admin", "is_cartographer"])
    .where(sql<boolean>`lower(email) = ${normalizedEmail}`)
    .executeTakeFirst();

  if (!user) return null;

  const isValid = await verifyPassword(password, user.password);
  if (!isValid) return null;

  let isAdmin = user.is_admin;
  if (!isAdmin && isAdminEmail(normalizedEmail)) {
    await db
      .updateTable("users")
      .set({ is_admin: true })
      .where("id", "=", user.id)
      .execute();
    isAdmin = true;
  }

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    is_admin: isAdmin,
    is_cartographer: user.is_cartographer,
  };
}

export async function listUsers() {
  return db
    .selectFrom("users")
    .select([
      "id",
      "email",
      "name",
      "is_admin",
      "is_cartographer",
      "created_at",
    ])
    .orderBy("created_at", "asc")
    .execute();
}

export async function updateUserRoles(
  targetUserId: string,
  roles: { is_admin: boolean; is_cartographer: boolean },
  actorUserId: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (targetUserId === actorUserId && !roles.is_admin) {
    return {
      ok: false,
      error: "Você não pode remover sua própria permissão de administrador.",
    };
  }

  const result = await db
    .updateTable("users")
    .set({
      is_admin: roles.is_admin,
      is_cartographer: roles.is_cartographer,
      updated_at: new Date(),
    })
    .where("id", "=", targetUserId)
    .executeTakeFirst();

  if (Number(result.numUpdatedRows) === 0) {
    return { ok: false, error: "Usuário não encontrado." };
  }

  return { ok: true };
}
