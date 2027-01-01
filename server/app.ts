/** Builds the Express app. Used by index.ts to serve it and by the tests to call it directly. */
import path from "node:path";
import type { Client } from "@libsql/client";
import cookieParser from "cookie-parser";
import express, { type Express } from "express";
import helmet from "helmet";
import { DocumentStore } from "./documents.js";
import { errorHandler } from "./errors.js";
import { createApiRouter } from "./routes.js";

interface AppOptions {
  database: Client;
  sessionSecret: string;
  isProduction: boolean;
  /** Folder with the built front end. Left out in tests and in development, where Vite serves it. */
  clientDirectory?: string;
}

/** Wires up security headers, body parsing, the API and the built front end. */
export function createApp({ database, sessionSecret, isProduction, clientDirectory }: AppOptions): Express {
  const app = express();
  // Render ends HTTPS at one proxy in front of the app. Secure cookies need this.
  app.set("trust proxy", 1);
  app.use(
    helmet({
      contentSecurityPolicy: {
        // Plain http is used locally, so only production upgrades requests to https.
        directives: { upgradeInsecureRequests: isProduction ? [] : null },
      },
      strictTransportSecurity: isProduction,
    }),
  );
  app.use(express.json({ limit: "5mb" }));
  app.use(cookieParser(sessionSecret));
  app.use("/api", createApiRouter(new DocumentStore(database), isProduction));

  if (clientDirectory) {
    app.use(express.static(clientDirectory));
    // Any other path is a page inside the single page app.
    app.get("/{*path}", (_request, response) => {
      response.sendFile(path.join(clientDirectory, "index.html"));
    });
  }

  app.use(errorHandler);
  return app;
}
