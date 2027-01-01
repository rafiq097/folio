/** All SQL for documents and shares, with the access rules. Used by routes.ts. */
import { randomUUID } from "node:crypto";
import type { Client, Row } from "@libsql/client";
import type {
  AccessRole,
  DocumentChanges,
  DocumentList,
  DocumentSummary,
  FolioDocument,
  Share,
  ShareRole,
  User,
} from "../shared/types.js";
import { HttpError, notFound } from "./errors.js";
import { cleanHtml } from "./sanitize.js";

// The join on shares plus the WHERE clause means a user without access simply gets no row.
// Every query built on this takes the user id twice.
const ACCESSIBLE_DOCUMENTS = `
  FROM documents
  JOIN users AS owner ON owner.id = documents.owner_id
  JOIN users AS updater ON updater.id = documents.updated_by
  LEFT JOIN shares ON shares.document_id = documents.id AND shares.user_id = ?
  WHERE (documents.owner_id = ? OR shares.user_id IS NOT NULL)`;

const SUMMARY_COLUMNS = `documents.id, documents.title, documents.version, documents.updated_at,
  owner.name AS owner_name, updater.name AS updated_by_name, COALESCE(shares.role, 'owner') AS role`;

/** How much stored HTML the home page preview uses. Enough to fill a small page. */
const PREVIEW_HTML_LENGTH = 1500;

/** Turns a database row into a document without its text. */
function toSummary(row: Row): DocumentSummary {
  return {
    id: String(row.id),
    title: String(row.title),
    ownerName: String(row.owner_name),
    role: row.role as AccessRole,
    version: Number(row.version),
    updatedAt: String(row.updated_at),
    updatedByName: String(row.updated_by_name),
  };
}

/** Turns a database row into a user. */
function toUser(row: Row): User {
  return { id: String(row.id), name: String(row.name), email: String(row.email) };
}

/** Reads and writes documents on behalf of a user, enforcing access on every call. */
export class DocumentStore {
  constructor(private readonly database: Client) {}

  /** Lists the seeded users for the sign-in page. */
  async listUsers(): Promise<User[]> {
    const result = await this.database.execute("SELECT id, name, email FROM users ORDER BY name");
    return result.rows.map(toUser);
  }

  /** Finds a user by id or email, or returns null. */
  async findUser(column: "id" | "email", value: string): Promise<User | null> {
    const result = await this.database.execute({
      sql: `SELECT id, name, email FROM users WHERE ${column} = ?`,
      args: [value],
    });
    return result.rows[0] ? toUser(result.rows[0]) : null;
  }

  /** Lists documents the user owns and documents shared with them, newest first. */
  async list(userId: string): Promise<DocumentList> {
    const result = await this.database.execute({
      sql: `SELECT ${SUMMARY_COLUMNS}, substr(documents.content_html, 1, ${PREVIEW_HTML_LENGTH}) AS preview_html
            ${ACCESSIBLE_DOCUMENTS} ORDER BY documents.updated_at DESC`,
      args: [userId, userId],
    });
    // The cut can land inside a tag, so cleaning again closes open tags and drops broken ones.
    const items = result.rows.map((row) => ({
      ...toSummary(row),
      previewHtml: cleanHtml(String(row.preview_html)),
    }));
    return {
      owned: items.filter((item) => item.role === "owner"),
      shared: items.filter((item) => item.role !== "owner"),
    };
  }

  /** Loads one document, or throws 404 when it is missing or not shared with the user. */
  async get(documentId: string, userId: string): Promise<FolioDocument> {
    const result = await this.database.execute({
      sql: `SELECT ${SUMMARY_COLUMNS}, documents.content_html ${ACCESSIBLE_DOCUMENTS} AND documents.id = ?`,
      args: [userId, userId, documentId],
    });
    const row = result.rows[0];
    if (!row) throw notFound();
    return { ...toSummary(row), contentHtml: String(row.content_html) };
  }

  /** Creates a document owned by the user. */
  async create(userId: string, title: string, contentHtml: string): Promise<FolioDocument> {
    const documentId = randomUUID();
    await this.database.execute({
      sql: `INSERT INTO documents (id, owner_id, title, content_html, updated_at, updated_by)
            VALUES (?, ?, ?, ?, ?, ?)`,
      args: [documentId, userId, title, cleanHtml(contentHtml), new Date().toISOString(), userId],
    });
    return this.get(documentId, userId);
  }

  /**
   * Saves changes only if the document is still at `baseVersion`.
   * The version check is inside the UPDATE, so two saves at the same moment cannot both win.
   */
  async update(
    documentId: string,
    userId: string,
    baseVersion: number,
    changes: DocumentChanges,
  ): Promise<FolioDocument> {
    const current = await this.get(documentId, userId);
    if (current.role === "viewer") {
      throw new HttpError(403, "read_only", "You can view this document but not edit it.");
    }
    const result = await this.database.execute({
      sql: `UPDATE documents
            SET title = ?, content_html = ?, version = version + 1, updated_at = ?, updated_by = ?
            WHERE id = ? AND version = ?`,
      args: [
        changes.title ?? current.title,
        changes.contentHtml === undefined ? current.contentHtml : cleanHtml(changes.contentHtml),
        new Date().toISOString(),
        userId,
        documentId,
        baseVersion,
      ],
    });
    const latest = await this.get(documentId, userId);
    if (result.rowsAffected === 0) {
      throw new HttpError(409, "version_conflict", "Someone saved a newer version of this document.", latest);
    }
    return latest;
  }

  /** Deletes a document and its shares. Owner only. */
  async delete(documentId: string, userId: string): Promise<void> {
    await this.requireOwner(documentId, userId, "delete this document");
    await this.database.batch(
      [
        { sql: "DELETE FROM shares WHERE document_id = ?", args: [documentId] },
        { sql: "DELETE FROM documents WHERE id = ?", args: [documentId] },
      ],
      "write",
    );
  }

  /** Lists who a document is shared with. Owner only. */
  async listShares(documentId: string, userId: string): Promise<Share[]> {
    await this.requireOwner(documentId, userId, "see who has access");
    const result = await this.database.execute({
      sql: `SELECT users.id, users.name, users.email, shares.role
            FROM shares JOIN users ON users.id = shares.user_id
            WHERE shares.document_id = ? ORDER BY users.name`,
      args: [documentId],
    });
    return result.rows.map((row) => ({ user: toUser(row), role: row.role as ShareRole }));
  }

  /** Shares a document, or changes the role if it is already shared with that person. Owner only. */
  async share(documentId: string, userId: string, email: string, role: ShareRole): Promise<Share[]> {
    await this.requireOwner(documentId, userId, "share this document");
    const recipient = await this.findUser("email", email);
    if (!recipient) throw new HttpError(400, "unknown_user", `No Folio user has the email ${email}.`);
    if (recipient.id === userId) throw new HttpError(400, "already_owner", "You already own this document.");
    await this.database.execute({
      sql: `INSERT INTO shares (document_id, user_id, role) VALUES (?, ?, ?)
            ON CONFLICT (document_id, user_id) DO UPDATE SET role = excluded.role`,
      args: [documentId, recipient.id, role],
    });
    return this.listShares(documentId, userId);
  }

  /** Removes one person's access. Owner only. */
  async unshare(documentId: string, userId: string, recipientId: string): Promise<Share[]> {
    await this.requireOwner(documentId, userId, "remove access");
    await this.database.execute({
      sql: "DELETE FROM shares WHERE document_id = ? AND user_id = ?",
      args: [documentId, recipientId],
    });
    return this.listShares(documentId, userId);
  }

  /** Throws 404 without access, or 403 when the user has access but is not the owner. */
  private async requireOwner(documentId: string, userId: string, action: string): Promise<void> {
    const document = await this.get(documentId, userId);
    if (document.role !== "owner") {
      throw new HttpError(403, "owner_only", `Only the owner can ${action}.`);
    }
  }
}
