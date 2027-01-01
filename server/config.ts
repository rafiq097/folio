/** Reads settings from the environment. Used once at startup by index.ts. */
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

export interface Config {
  port: number;
  isProduction: boolean;
  sessionSecret: string;
  databaseUrl: string;
  databaseAuthToken?: string;
}

const DATA_DIRECTORY = "data";

/** Returns a required production variable, or stops the server with a clear message. */
function requireVariable(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} must be set when NODE_ENV=production.`);
  return value;
}

/** Creates a random secret on first local run and reuses it, so restarts keep people signed in. */
function readLocalSecret(): string {
  const secretPath = path.join(DATA_DIRECTORY, "session-secret");
  if (!existsSync(secretPath)) writeFileSync(secretPath, randomBytes(32).toString("hex"), { mode: 0o600 });
  return readFileSync(secretPath, "utf8");
}

/**
 * Loads the config. Production refuses to start without a secret and a hosted database,
 * because a local file on a free host would silently lose documents on restart.
 */
export function loadConfig(): Config {
  if (existsSync(".env")) process.loadEnvFile(".env");
  const isProduction = process.env.NODE_ENV === "production";
  if (!isProduction) mkdirSync(DATA_DIRECTORY, { recursive: true });
  return {
    port: Number(process.env.PORT) || 3000,
    isProduction,
    sessionSecret: isProduction
      ? requireVariable("SESSION_SECRET")
      : process.env.SESSION_SECRET || readLocalSecret(),
    databaseUrl: isProduction
      ? requireVariable("TURSO_DATABASE_URL")
      : process.env.TURSO_DATABASE_URL || `file:${DATA_DIRECTORY}/folio.db`,
    databaseAuthToken: process.env.TURSO_AUTH_TOKEN || undefined,
  };
}
