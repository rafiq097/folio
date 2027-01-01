/** Creates the tables and seeds the demo data. Used at startup and by every test. */
import { randomUUID } from "node:crypto";
import type { Client } from "@libsql/client";

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS documents (
    id TEXT PRIMARY KEY,
    owner_id TEXT NOT NULL REFERENCES users(id),
    title TEXT NOT NULL,
    content_html TEXT NOT NULL,
    version INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT NOT NULL,
    updated_by TEXT NOT NULL REFERENCES users(id)
  )`,
  `CREATE TABLE IF NOT EXISTS shares (
    document_id TEXT NOT NULL REFERENCES documents(id),
    user_id TEXT NOT NULL REFERENCES users(id),
    role TEXT NOT NULL CHECK (role IN ('viewer', 'editor')),
    PRIMARY KEY (document_id, user_id)
  )`,
  "CREATE INDEX IF NOT EXISTS documents_by_owner ON documents(owner_id)",
  "CREATE INDEX IF NOT EXISTS shares_by_user ON shares(user_id)",
];

const SEED_USERS = [
  { id: "alice", email: "alice@folio.test", name: "Alice" },
  { id: "bob", email: "bob@folio.test", name: "Bob" },
  { id: "carol", email: "carol@folio.test", name: "Carol" },
];

const SAMPLE_HTML = [
  "<h1>Welcome to Folio</h1>",
  "<p>This sample belongs to <strong>Alice</strong> and is shared with <strong>Bob</strong> as an editor. Carol cannot open it.</p>",
  "<h2>Things to try</h2>",
  "<ol><li><p>Edit this page and watch the save status.</p></li>",
  "<li><p>Share it with Carol as a <em>viewer</em>.</p></li>",
  "<li><p>Open it in two windows and edit both to see a <u>version conflict</u>.</p></li></ol>",
].join("");

/** Creates missing tables. On the very first run it also adds the users and the sample document. */
export async function prepareDatabase(database: Client): Promise<void> {
  await database.batch(SCHEMA, "write");
  const existingUsers = await database.execute("SELECT 1 FROM users LIMIT 1");
  // Seeding only once means a deleted sample document stays deleted after a restart.
  if (existingUsers.rows.length > 0) return;

  const sampleId = randomUUID();
  await database.batch(
    [
      ...SEED_USERS.map(({ id, email, name }) => ({
        sql: "INSERT INTO users (id, email, name) VALUES (?, ?, ?)",
        args: [id, email, name],
      })),
      {
        sql: `INSERT INTO documents (id, owner_id, title, content_html, updated_at, updated_by)
              VALUES (?, 'alice', 'Welcome to Folio', ?, ?, 'alice')`,
        args: [sampleId, SAMPLE_HTML, new Date().toISOString()],
      },
      {
        sql: "INSERT INTO shares (document_id, user_id, role) VALUES (?, 'bob', 'editor')",
        args: [sampleId],
      },
    ],
    "write",
  );
}
