/** Typed calls to the Folio API. Every page talks to the server through this file. */
import type {
  ApiErrorBody,
  DocumentChanges,
  DocumentList,
  FolioDocument,
  Share,
  ShareRole,
  User,
} from "../../shared/types";

/** A failed request, with a message that can be shown to the user as it is. */
export class ApiError extends Error {
  constructor(
    readonly code: string,
    message: string,
    /** The newest version of the document. Set only when a save hits a version conflict. */
    readonly latest?: FolioDocument,
  ) {
    super(message);
  }
}

/** Sends a request and returns the JSON body, or throws an ApiError. */
async function send<Result>(method: string, path: string, body?: object): Promise<Result> {
  const isUpload = body instanceof FormData;
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: body && !isUpload ? { "Content-Type": "application/json" } : undefined,
      body: isUpload ? body : body && JSON.stringify(body),
    });
  } catch {
    throw new ApiError("offline", "Folio cannot reach the server. Check your connection and try again.");
  }
  if (response.ok) return response.status === 204 ? (undefined as Result) : response.json();
  const failure: ApiErrorBody | null = await response.json().catch(() => null);
  throw new ApiError(
    failure?.error.code ?? "server_error",
    failure?.error.message ?? "The server did not answer as expected. Please try again.",
    failure?.latest,
  );
}

const documentPath = (documentId: string) => `/documents/${encodeURIComponent(documentId)}`;

export const api = {
  users: () => send<User[]>("GET", "/users"),
  session: () => send<{ user: User | null }>("GET", "/session"),
  signIn: (email: string) => send<{ user: User }>("POST", "/session", { email }),
  signOut: () => send<void>("DELETE", "/session"),

  listDocuments: () => send<DocumentList>("GET", "/documents"),
  getDocument: (documentId: string) => send<FolioDocument>("GET", documentPath(documentId)),
  createDocument: () => send<FolioDocument>("POST", "/documents", {}),
  deleteDocument: (documentId: string) => send<void>("DELETE", documentPath(documentId)),
  saveDocument: (documentId: string, baseVersion: number, changes: DocumentChanges) =>
    send<FolioDocument>("PATCH", documentPath(documentId), { ...changes, baseVersion }),
  importFile: (file: File) => {
    const form = new FormData();
    form.append("file", file);
    return send<FolioDocument>("POST", "/documents/import", form);
  },

  listShares: (documentId: string) => send<Share[]>("GET", `${documentPath(documentId)}/shares`),
  share: (documentId: string, email: string, role: ShareRole) =>
    send<Share[]>("PUT", `${documentPath(documentId)}/shares`, { email, role }),
  unshare: (documentId: string, userId: string) =>
    send<Share[]>("DELETE", `${documentPath(documentId)}/shares/${encodeURIComponent(userId)}`),
};

/** Turns anything thrown into text for the user. */
export function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : "Something went wrong. Please try again.";
}
