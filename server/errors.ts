/** Errors that are safe to show to users, and the middleware that turns any error into JSON. */
import type { ErrorRequestHandler } from "express";
import { MulterError } from "multer";
import { ZodError } from "zod";
import type { ApiErrorBody, FolioDocument } from "../shared/types.js";

/** An expected failure with an HTTP status, a stable code and a message for the user. */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly latest?: FolioDocument,
  ) {
    super(message);
  }
}

/** Same answer for "does not exist" and "no access", so document ids cannot be probed. */
export function notFound(): HttpError {
  return new HttpError(404, "not_found", "This document does not exist or you do not have access to it.");
}

/** Maps errors thrown by libraries to an HttpError, or null when the error is unexpected. */
function translateError(error: unknown): HttpError | null {
  if (error instanceof HttpError) return error;
  if (error instanceof ZodError) {
    return new HttpError(400, "invalid_input", error.issues[0]?.message ?? "The request is not valid.");
  }
  if (error instanceof MulterError) {
    return error.code === "LIMIT_FILE_SIZE"
      ? new HttpError(413, "file_too_large", "This file is larger than 2 MB. Choose a smaller file.")
      : new HttpError(400, "invalid_upload", "Upload exactly one file.");
  }
  const bodyErrorType = (error as { type?: string } | null)?.type;
  if (bodyErrorType === "entity.too.large") {
    return new HttpError(413, "document_too_large", "This document is too large to save.");
  }
  if (bodyErrorType === "entity.parse.failed") {
    return new HttpError(400, "invalid_json", "The request body is not valid JSON.");
  }
  return null;
}

/** Last Express middleware: sends known errors as they are and hides the details of the rest. */
export const errorHandler: ErrorRequestHandler = (error, _request, response, next) => {
  if (response.headersSent) return next(error);
  const known = translateError(error);
  if (!known) console.error(error);
  const { status, code, message, latest } =
    known ?? new HttpError(500, "server_error", "Something went wrong on our side. Please try again.");
  const body: ApiErrorBody = { error: { code, message }, latest };
  response.status(status).json(body);
};
