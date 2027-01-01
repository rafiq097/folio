/** Entry point: loads settings, prepares the database and starts the server. */
import { existsSync } from "node:fs";
import path from "node:path";
import { createClient } from "@libsql/client";
import { createApp } from "./app.js";
import { loadConfig } from "./config.js";
import { prepareDatabase } from "./database.js";

const config = loadConfig();
const database = createClient({ url: config.databaseUrl, authToken: config.databaseAuthToken });
await prepareDatabase(database);

const clientDirectory = path.resolve("dist/client");
const app = createApp({
  database,
  sessionSecret: config.sessionSecret,
  isProduction: config.isProduction,
  clientDirectory: existsSync(clientDirectory) ? clientDirectory : undefined,
});

app.listen(config.port, (error) => {
  if (error) throw error;
  console.log(`Folio is running on http://localhost:${config.port}`);
});
