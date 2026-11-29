import { sql } from "kysely";
import { db } from "../app/db/connection";

async function main() {
  const email = process.argv[2]?.trim().toLowerCase();

  if (!email) {
    console.error("Usage: npm run db:make-admin <email>");
    process.exit(1);
  }

  const user = await db
    .selectFrom("users")
    .select(["id", "email", "name", "is_admin"])
    .where(sql<boolean>`lower(email) = ${email}`)
    .executeTakeFirst();

  if (!user) {
    console.error(`User not found: ${email}`);
    process.exit(1);
  }

  if (user.is_admin) {
    console.log(`${user.email} (${user.name}) is already an admin.`);
    process.exit(0);
  }

  await db
    .updateTable("users")
    .set({ is_admin: true })
    .where("id", "=", user.id)
    .execute();

  console.log(`Granted admin role to ${user.email} (${user.name}).`);
  process.exit(0);
}

main().catch((error) => {
  console.error("Failed to promote user:", error);
  process.exit(1);
});
