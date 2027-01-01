/** The JSON API: validates input, then calls the document store. Mounted at /api by app.ts. */
import { Router, type Response } from "express";
import multer from "multer";
import { z } from "zod";
import { DEFAULT_TITLE, IMPORT_MAX_BYTES, TITLE_MAX_LENGTH, type User } from "../shared/types.js";
import type { DocumentStore } from "./documents.js";
import { HttpError } from "./errors.js";
import { importFile } from "./import.js";
import { endSession, readSession, requireUser, startSession } from "./session.js";

/** Below the 5 MB request limit in app.ts, and above what a 2 MB import normally becomes. */
const CONTENT_MAX_LENGTH = 4_000_000;

const emailSchema = z
  .string("Enter an email address.")
  .trim()
  .toLowerCase()
  .pipe(z.email("Enter a valid email address."));
const titleSchema = z
  .string("The title must be text.")
  .trim()
  .min(1, "The title cannot be empty.")
  .max(TITLE_MAX_LENGTH, `The title can be at most ${TITLE_MAX_LENGTH} characters.`);
const contentSchema = z
  .string("The content must be HTML text.")
  .max(CONTENT_MAX_LENGTH, "This document is too large to save.");

const signInSchema = z.object({ email: emailSchema }, "Enter an email address.");
const createSchema = z.object({ title: titleSchema.default(DEFAULT_TITLE) }, "The request is not valid.");
const updateSchema = z
  .object(
    {
      title: titleSchema.optional(),
      contentHtml: contentSchema.optional(),
      baseVersion: z.int("baseVersion must be the version you last loaded.").positive(),
    },
    "The request is not valid.",
  )
  .refine((body) => body.title !== undefined || body.contentHtml !== undefined, "There is nothing to save.");
const shareSchema = z.object(
  { email: emailSchema, role: z.enum(["viewer", "editor"], "The role must be viewer or editor.") },
  "Enter an email address and a role.",
);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: IMPORT_MAX_BYTES, files: 1 },
  // Without this, names such as "resume" with accents arrive garbled.
  defParamCharset: "utf8",
});

/** The signed-in user that requireUser stored for this request. */
const currentUser = (response: Response): User => response.locals.user;

/** Builds the API router. */
export function createApiRouter(store: DocumentStore, isProduction: boolean): Router {
  const router = Router();

  router.get("/health", (_request, response) => {
    response.json({ ok: true });
  });

  router.get("/users", async (_request, response) => {
    response.json(await store.listUsers());
  });

  router.get("/session", async (request, response) => {
    response.json({ user: await readSession(request, store) });
  });

  router.post("/session", async (request, response) => {
    const { email } = signInSchema.parse(request.body);
    const user = await store.findUser("email", email);
    if (!user) throw new HttpError(401, "unknown_user", "No Folio user has that email. Pick a demo user.");
    startSession(response, user, isProduction);
    response.json({ user });
  });

  router.delete("/session", (_request, response) => {
    endSession(response, isProduction);
    response.status(204).end();
  });

  router.use("/documents", requireUser(store), createDocumentRouter(store));

  router.use(() => {
    throw new HttpError(404, "unknown_route", "This API route does not exist.");
  });

  return router;
}

/** Document, import and share routes. All of them need a signed-in user. */
function createDocumentRouter(store: DocumentStore): Router {
  const router = Router();

  router.get("/", async (_request, response) => {
    response.json(await store.list(currentUser(response).id));
  });

  router.post("/", async (request, response) => {
    const { title } = createSchema.parse(request.body ?? {});
    response.status(201).json(await store.create(currentUser(response).id, title, ""));
  });

  router.post("/import", upload.single("file"), async (request, response) => {
    if (!request.file) throw new HttpError(400, "no_file", "Choose a file to import.");
    const { title, contentHtml } = await importFile(request.file.originalname, request.file.buffer);
    if (contentHtml.length > CONTENT_MAX_LENGTH) {
      throw new HttpError(413, "file_too_large", "This file is too large once converted. Choose a smaller file.");
    }
    response.status(201).json(await store.create(currentUser(response).id, title, contentHtml));
  });

  router.get("/:id", async (request, response) => {
    response.json(await store.get(request.params.id, currentUser(response).id));
  });

  router.patch("/:id", async (request, response) => {
    const { baseVersion, ...changes } = updateSchema.parse(request.body);
    response.json(await store.update(request.params.id, currentUser(response).id, baseVersion, changes));
  });

  router.delete("/:id", async (request, response) => {
    await store.delete(request.params.id, currentUser(response).id);
    response.status(204).end();
  });

  router.get("/:id/shares", async (request, response) => {
    response.json(await store.listShares(request.params.id, currentUser(response).id));
  });

  router.put("/:id/shares", async (request, response) => {
    const { email, role } = shareSchema.parse(request.body);
    response.json(await store.share(request.params.id, currentUser(response).id, email, role));
  });

  router.delete("/:id/shares/:userId", async (request, response) => {
    const { id, userId } = request.params;
    response.json(await store.unshare(id, currentUser(response).id, userId));
  });

  return router;
}
