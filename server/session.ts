/** Mock sign-in: a signed, httpOnly cookie that holds a user id and an expiry time. */
import type { CookieOptions, Request, RequestHandler, Response } from "express";
import type { User } from "../shared/types.js";
import type { DocumentStore } from "./documents.js";
import { HttpError } from "./errors.js";

const COOKIE_NAME = "folio_session";
const SESSION_LENGTH_MS = 7 * 24 * 60 * 60 * 1000;

/** Cookie flags. sameSite "lax" stops other sites from sending writes as the signed-in user. */
function cookieOptions(isProduction: boolean): CookieOptions {
  return { httpOnly: true, sameSite: "lax", secure: isProduction, path: "/" };
}

/** Signs a user in. The expiry is part of the signed value, so the server can enforce it. */
export function startSession(response: Response, user: User, isProduction: boolean): void {
  response.cookie(COOKIE_NAME, `${user.id}:${Date.now() + SESSION_LENGTH_MS}`, {
    ...cookieOptions(isProduction),
    signed: true,
    maxAge: SESSION_LENGTH_MS,
  });
}

/** Signs the user out. */
export function endSession(response: Response, isProduction: boolean): void {
  response.clearCookie(COOKIE_NAME, cookieOptions(isProduction));
}

/** Reads the signed-in user, or null when the cookie is missing, tampered with or expired. */
export async function readSession(request: Request, store: DocumentStore): Promise<User | null> {
  // cookie-parser sets the value to false when the signature does not match.
  const value: string | false | undefined = request.signedCookies[COOKIE_NAME];
  if (!value) return null;
  const [userId, expiresAt] = value.split(":");
  if (Number(expiresAt) < Date.now()) return null;
  return store.findUser("id", userId);
}

/** Blocks signed-out requests and stores the user in `response.locals.user` for the routes. */
export function requireUser(store: DocumentStore): RequestHandler {
  return async (request, response, next) => {
    const user = await readSession(request, store);
    if (!user) throw new HttpError(401, "signed_out", "Please sign in to continue.");
    response.locals.user = user;
    next();
  };
}
