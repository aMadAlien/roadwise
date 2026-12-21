import { readFile } from "node:fs/promises";

const migrations = [
  { version: "001_create_users", file: "001_create_users.sql" },
  { version: "002_add_telegram_sessions", file: "002_add_telegram_sessions.sql" },
  { version: "003_add_user_storage", file: "003_add_user_storage.sql" },
  { version: "004_add_instructors", file: "../prisma/migrations/20261216000000_instructors/migration.sql" },
  { version: "005_instructor_deactivated", file: "../prisma/migrations/20261216010000_instructor_deactivated/migration.sql" },
  { version: "006_schools_and_ownership", file: "../prisma/migrations/20261217000000_schools_and_ownership/migration.sql" },
  { version: "007_private_moderation_notes", file: "../prisma/migrations/20261221020000_private_moderation_notes/migration.sql" }
];

async function migrate(pool) {
  let client;
  try {
    client = await pool.connect();
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);

    for (const migration of migrations) {
      const applied = await client.query(
        "SELECT 1 FROM schema_migrations WHERE version = $1",
        [migration.version]
      );
      if (applied.rowCount) continue;

      const sql = await readFile(new URL(`./${migration.file}`, import.meta.url), "utf8");
      await client.query("BEGIN");
      try {
        await client.query(sql);
        await client.query("INSERT INTO schema_migrations (version) VALUES ($1)", [migration.version]);
        await client.query("COMMIT");
        console.log(`Applied database migration: ${migration.version}`);
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      }
    }
    console.log("Database migrations are up to date.");
  } finally {
    if (client) client.release();
    await pool.end();
  }
}

if (!process.env.DATABASE_URL) {
  console.error("Database migration failed: DATABASE_URL is required.");
  process.exitCode = 1;
} else {
  const { pool } = await import("./database.mjs");
  migrate(pool).catch((error) => {
    console.error("Database migration failed:", error);
    process.exitCode = 1;
  });
}
