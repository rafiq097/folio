/** Types and limits shared by the API and the front end, so the two cannot drift apart. */

export const IMPORT_EXTENSIONS = [".txt", ".md", ".docx"] as const;
export type ImportExtension = (typeof IMPORT_EXTENSIONS)[number];
export const IMPORT_MAX_BYTES = 2 * 1024 * 1024;
export const IMPORT_HINT = ".txt, .md or .docx, up to 2 MB";
export const TITLE_MAX_LENGTH = 200;
export const DEFAULT_TITLE = "Untitled document";

/** Roles an owner can hand out. */
export type ShareRole = "viewer" | "editor";
/** What the signed-in user may do with one document. */
export type AccessRole = "owner" | ShareRole;

export interface User {
  id: string;
  name: string;
  email: string;
}

/** What a document is, without its text. */
export interface DocumentSummary {
  id: string;
  title: string;
  ownerName: string;
  role: AccessRole;
  version: number;
  updatedAt: string;
  updatedByName: string;
}

/** A full document, as loaded by the editor. */
export interface FolioDocument extends DocumentSummary {
  contentHtml: string;
}

/** A home page entry, with the start of the text for its page preview. */
export interface DocumentListItem extends DocumentSummary {
  previewHtml: string;
}

export interface DocumentList {
  owned: DocumentListItem[];
  shared: DocumentListItem[];
}

/** One person a document is shared with. */
export interface Share {
  user: User;
  role: ShareRole;
}

/** Fields a save may change. */
export interface DocumentChanges {
  title?: string;
  contentHtml?: string;
}

/** Body of every failed API response. `latest` is set only on a version conflict. */
export interface ApiErrorBody {
  error: { code: string; message: string };
  latest?: FolioDocument;
}
