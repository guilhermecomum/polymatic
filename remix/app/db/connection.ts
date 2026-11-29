import { Kysely, PostgresDialect } from "kysely";
import { Pool } from "pg";
import type { Database } from "./types";

const databaseUrl = process.env.DATABASE_URL ?? "";
const disableSsl =
  databaseUrl.includes("localhost") ||
  databaseUrl.includes("127.0.0.1") ||
  databaseUrl.includes("sslmode=disable");

const dialect = new PostgresDialect({
  pool: new Pool({
    connectionString: databaseUrl,
    ssl: disableSsl ? false : { rejectUnauthorized: false },
  }),
});

export const db = new Kysely<Database>({
  dialect,
});
