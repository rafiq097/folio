/** Home: create or import a document, and list owned and shared documents. */
import { FilePlus2, FileText, LogOut, Trash2, Upload } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type ChangeEvent } from "react";
import { Link, useNavigate } from "react-router";
import {
  IMPORT_EXTENSIONS,
  IMPORT_HINT,
  IMPORT_MAX_BYTES,
  type DocumentList,
  type DocumentSummary,
  type FolioDocument,
} from "../../../shared/types";
import { useSession } from "../App";
import { api, errorMessage } from "../api";
import { Brand } from "../components/Brand";
import { ErrorState, InlineError, Loading } from "../components/Feedback";
import { Modal } from "../components/Modal";

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

export function HomePage() {
  const { user, signOut } = useSession();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [documents, setDocuments] = useState<DocumentList | null>(null);
  const [loadFailure, setLoadFailure] = useState("");
  const [actionFailure, setActionFailure] = useState("");
  const [busyAction, setBusyAction] = useState<"create" | "import" | null>(null);
  const [documentToDelete, setDocumentToDelete] = useState<DocumentSummary | null>(null);

  const loadDocuments = useCallback(
    () =>
      api
        .listDocuments()
        .then(setDocuments)
        .catch((error) => setLoadFailure(errorMessage(error))),
    [],
  );
  useEffect(() => void loadDocuments(), [loadDocuments]);

  /** Runs create or import, then opens the new document. */
  async function openNew(action: "create" | "import", makeDocument: () => Promise<FolioDocument>) {
    setBusyAction(action);
    setActionFailure("");
    try {
      await navigate(`/documents/${(await makeDocument()).id}`);
    } catch (error) {
      setActionFailure(errorMessage(error));
    } finally {
      setBusyAction(null);
    }
  }

  function importChosenFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Cleared so that choosing the same file again still triggers a change.
    event.target.value = "";
    if (!file) return;
    if (file.size > IMPORT_MAX_BYTES) {
      setActionFailure("This file is larger than 2 MB. Choose a smaller file.");
      return;
    }
    void openNew("import", () => api.importFile(file));
  }

  if (loadFailure) return <ErrorState title="Your documents did not load" message={loadFailure} />;

  return (
    <div className="home">
      <title>Documents - Folio</title>
      <header className="home-header">
        <Brand />
        <span className="avatar" aria-hidden>
          {user.name[0]}
        </span>
        <span className="user-name">{user.name}</span>
        <button
          type="button"
          className="button quiet"
          onClick={() => signOut().catch((error) => setActionFailure(errorMessage(error)))}
        >
          <LogOut aria-hidden /> Sign out
        </button>
      </header>

      <main>
        <h1>Documents</h1>
        <div className="home-actions">
          <button
            type="button"
            className="button primary"
            disabled={busyAction !== null}
            onClick={() => openNew("create", api.createDocument)}
          >
            <FilePlus2 aria-hidden /> {busyAction === "create" ? "Creating..." : "New document"}
          </button>
          <button
            type="button"
            className="button"
            disabled={busyAction !== null}
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload aria-hidden /> {busyAction === "import" ? "Importing..." : "Import file"}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            hidden
            accept={IMPORT_EXTENSIONS.join(",")}
            aria-label="File to import"
            onChange={importChosenFile}
          />
          <span className="muted">{IMPORT_HINT}</span>
        </div>
        <InlineError message={actionFailure} />

        {documents ? (
          <>
            <DocumentSection
              title="Owned by you"
              emptyText="Nothing here yet. Create a document or import a file to start."
              documents={documents.owned}
              onDelete={setDocumentToDelete}
            />
            <DocumentSection
              title="Shared with you"
              emptyText="When someone shares a document with you, it shows up here."
              documents={documents.shared}
            />
          </>
        ) : (
          <Loading label="Loading documents" />
        )}
      </main>

      {documentToDelete && (
        <DeleteDialog
          document={documentToDelete}
          onClose={() => setDocumentToDelete(null)}
          onDeleted={() => {
            setDocumentToDelete(null);
            void loadDocuments();
          }}
        />
      )}
    </div>
  );
}

interface DocumentSectionProps {
  title: string;
  emptyText: string;
  documents: DocumentSummary[];
  /** Passed only for owned documents, because only owners can delete. */
  onDelete?: (document: DocumentSummary) => void;
}

/** One titled list of documents, or a hint when it is empty. */
function DocumentSection({ title, emptyText, documents, onDelete }: DocumentSectionProps) {
  return (
    <section>
      <h2>{title}</h2>
      {documents.length === 0 ? (
        <p className="empty">{emptyText}</p>
      ) : (
        <ul className="document-list">
          {documents.map((document) => (
            <li key={document.id}>
              <FileText aria-hidden />
              <div>
                <Link to={`/documents/${document.id}`}>{document.title}</Link>
                <span className="muted">
                  {!onDelete && `From ${document.ownerName}. `}
                  Saved {dateFormat.format(new Date(document.updatedAt))} by {document.updatedByName}
                </span>
              </div>
              {onDelete ? (
                <button
                  type="button"
                  className="icon-button"
                  title="Delete"
                  aria-label={`Delete ${document.title}`}
                  onClick={() => onDelete(document)}
                >
                  <Trash2 aria-hidden />
                </button>
              ) : (
                <span className="badge">{document.role === "editor" ? "Can edit" : "View only"}</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

interface DeleteDialogProps {
  document: DocumentSummary;
  onClose: () => void;
  onDeleted: () => void;
}

/** Asks before deleting, because there is no way to undo it. */
function DeleteDialog({ document, onClose, onDeleted }: DeleteDialogProps) {
  const [isDeleting, setIsDeleting] = useState(false);
  const [failure, setFailure] = useState("");

  async function confirmDelete() {
    setIsDeleting(true);
    try {
      await api.deleteDocument(document.id);
      onDeleted();
    } catch (error) {
      setFailure(errorMessage(error));
      setIsDeleting(false);
    }
  }

  return (
    <Modal title="Delete this document?" onClose={onClose}>
      <p>
        "{document.title}" will be deleted for you and everyone it is shared with. This cannot be undone.
      </p>
      <InlineError message={failure} />
      <div className="button-row">
        <button type="button" className="button" onClick={onClose}>
          Cancel
        </button>
        <button type="button" className="button danger" disabled={isDeleting} onClick={confirmDelete}>
          {isDeleting ? "Deleting..." : "Delete"}
        </button>
      </div>
    </Modal>
  );
}
