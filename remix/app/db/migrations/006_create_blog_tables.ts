import { type Kysely, sql } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  await db.schema
    .createTable("blogs")
    .addColumn("id", "varchar(255)", (col) => col.primaryKey())
    .addColumn("slug", "varchar(100)", (col) => col.notNull().unique())
    .addColumn("title", "varchar(255)", (col) => col.notNull())
    .addColumn("description", "text")
    .addColumn("user_id", "varchar(255)", (col) =>
      col.references("users.id").onDelete("cascade")
    )
    .addColumn("is_official", "boolean", (col) => col.notNull().defaultTo(false))
    .addColumn("created_at", "timestamp", (col) =>
      col.defaultTo(sql`now()`).notNull()
    )
    .addColumn("updated_at", "timestamp", (col) =>
      col.defaultTo(sql`now()`).notNull()
    )
    .execute();

  await db.schema
    .createTable("blog_posts")
    .addColumn("id", "varchar(255)", (col) => col.primaryKey())
    .addColumn("blog_id", "varchar(255)", (col) =>
      col.notNull().references("blogs.id").onDelete("cascade")
    )
    .addColumn("author_id", "varchar(255)", (col) =>
      col.references("users.id").onDelete("set null")
    )
    .addColumn("slug", "varchar(180)", (col) => col.notNull())
    .addColumn("title", "varchar(255)", (col) => col.notNull())
    .addColumn("subtitle", "text")
    .addColumn("content", "text", (col) => col.notNull())
    .addColumn("published", "boolean", (col) => col.notNull().defaultTo(false))
    .addColumn("published_at", "timestamp")
    .addColumn("created_at", "timestamp", (col) =>
      col.defaultTo(sql`now()`).notNull()
    )
    .addColumn("updated_at", "timestamp", (col) =>
      col.defaultTo(sql`now()`).notNull()
    )
    .addUniqueConstraint("blog_posts_blog_id_slug_unique", ["blog_id", "slug"])
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema.dropTable("blog_posts").execute();
  await db.schema.dropTable("blogs").execute();
}
