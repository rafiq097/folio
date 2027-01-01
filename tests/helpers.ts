/** Shared test setup: a fresh in-memory app per test, and signed-in clients for the demo users. */
import { createClient } from "@libsql/client";
import request from "supertest";
import type { DocumentList, FolioDocument } from "../shared/types";
import { createApp } from "../server/app";
import { prepareDatabase } from "../server/database";

export type Agent = ReturnType<typeof request.agent>;

/** Starts an app with its own seeded database. */
export async function createTestApp() {
  const database = createClient({ url: ":memory:" });
  await prepareDatabase(database);
  const app = createApp({ database, sessionSecret: "test-secret", isProduction: false });

  /** Signs in as a demo user and keeps the cookie for later requests. */
  const signIn = async (name: "alice" | "bob" | "carol"): Promise<Agent> => {
    const agent = request.agent(app);
    await agent.post("/api/session").send({ email: `${name}@folio.test` }).expect(200);
    return agent;
  };
  return { app, database, signIn };
}

/** Creates a document and returns it. */
export async function createDocument(agent: Agent, title = "Plan"): Promise<FolioDocument> {
  const response = await agent.post("/api/documents").send({ title }).expect(201);
  return response.body;
}

/** Loads the home page lists. */
export async function listDocuments(agent: Agent): Promise<DocumentList> {
  return (await agent.get("/api/documents").expect(200)).body;
}
