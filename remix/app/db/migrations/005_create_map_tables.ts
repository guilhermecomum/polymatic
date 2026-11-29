import { type Kysely, sql } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  await db.schema
    .createTable("map_entries")
    .addColumn("id", "varchar(255)", (col) => col.primaryKey())
    .addColumn("name", "varchar(255)", (col) => col.notNull())
    .addColumn("country", "varchar(255)", (col) => col.notNull())
    .addColumn("pattern", "varchar(64)", (col) => col.notNull())
    .addColumn("description", "text")
    .addColumn("youtube_url", "varchar(500)")
    .addColumn("latitude", "double precision", (col) => col.notNull())
    .addColumn("longitude", "double precision", (col) => col.notNull())
    .addColumn("bpm", "integer", (col) => col.notNull().defaultTo(120))
    .addColumn("sample", "varchar(255)", (col) =>
      col.notNull().defaultTo("/samples/brazilian-percussion/agogo1.wav")
    )
    .addColumn("created_by", "varchar(255)", (col) =>
      col.references("users.id").onDelete("set null")
    )
    .addColumn("created_at", "timestamp", (col) =>
      col.defaultTo(sql`now()`).notNull()
    )
    .addColumn("updated_at", "timestamp", (col) =>
      col.defaultTo(sql`now()`).notNull()
    )
    .execute();

  await db.schema
    .createTable("map_routes")
    .addColumn("id", "varchar(255)", (col) => col.primaryKey())
    .addColumn("name", "varchar(255)", (col) => col.notNull())
    .addColumn("description", "text")
    .addColumn("created_by", "varchar(255)", (col) =>
      col.references("users.id").onDelete("set null")
    )
    .addColumn("created_at", "timestamp", (col) =>
      col.defaultTo(sql`now()`).notNull()
    )
    .addColumn("updated_at", "timestamp", (col) =>
      col.defaultTo(sql`now()`).notNull()
    )
    .execute();

  await db.schema
    .createTable("map_route_entries")
    .addColumn("route_id", "varchar(255)", (col) =>
      col.notNull().references("map_routes.id").onDelete("cascade")
    )
    .addColumn("entry_id", "varchar(255)", (col) =>
      col.notNull().references("map_entries.id").onDelete("cascade")
    )
    .addColumn("position", "integer", (col) => col.notNull())
    .addPrimaryKeyConstraint("map_route_entries_pk", ["route_id", "entry_id"])
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema.dropTable("map_route_entries").execute();
  await db.schema.dropTable("map_routes").execute();
  await db.schema.dropTable("map_entries").execute();
}
