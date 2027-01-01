/** The open document: title, toolbar, text, autosave, sharing and conflict handling. */
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Link, useBlocker } from "react-router";
import { TITLE_MAX_LENGTH, type FolioDocument } from "../../../shared/types";
import { api } from "../api";
import { InlineError } from "../components/Feedback";
import { Modal } from "../components/Modal";
import { formatSavedTime } from "../format";
import { AutosaveQueue } from "./autosave";
import { SaveStatus } from "./SaveStatus";
import { ShareDialog } from "./ShareDialog";
import { Toolbar } from "./Toolbar";

// Only what the toolbar offers and the server keeps. Anything more would vanish on reopen.
const EXTENSIONS = [
  StarterKit.configure({
    heading: { levels: [1, 2, 3] },
    blockquote: false,
    code: false,
    codeBlock: false,
    horizontalRule: false,
    link: false,
    strike: false,
    // It would add an empty line when a document opens, which counts as an edit and triggers a save.
    trailingNode: false,
  }),
];

/** Creates the autosave queue for a document and keeps the component in step with its state. */
function useAutosave(document: FolioDocument) {
  const [queue] = useState(
    () =>
      new AutosaveQueue(document.version, (baseVersion, changes) =>
        api.saveDocument(document.id, baseVersion, changes),
      ),
  );
  const state = useSyncExternalStore(queue.subscribe, queue.getState);
  useEffect(() => () => queue.stopTimer(), [queue]);

  // Closing or reloading the tab cannot wait for a save, so the browser asks first.
  useEffect(() => {
    if (state.status === "saved") return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [state.status]);

  return { queue, state };
}

interface DocumentEditorProps {
  document: FolioDocument;
  /** Swaps in another version of the document, for "load latest". */
  onReplace: (document: FolioDocument) => void;
}

export function DocumentEditor({ document, onReplace }: DocumentEditorProps) {
  const canEdit = document.role !== "viewer";
  const { queue, state } = useAutosave(document);
  const [title, setTitle] = useState(document.title);
  // The last title that was not blank. A blank title is never saved.
  const [savedTitle, setSavedTitle] = useState(document.title);
  const [isSharing, setIsSharing] = useState(false);

  const editor = useEditor({
    extensions: EXTENSIONS,
    content: document.contentHtml,
    editable: canEdit,
    autofocus: canEdit && document.contentHtml === "",
    editorProps: { attributes: { "aria-label": "Document text", class: "document-text rich-text" } },
    onUpdate: ({ editor: current }) => queue.queue({ contentHtml: current.getHTML() }),
  });

  function changeTitle(newTitle: string) {
    setTitle(newTitle);
    const trimmed = newTitle.trim();
    if (!trimmed) return;
    setSavedTitle(trimmed);
    queue.queue({ title: trimmed });
  }

  return (
    <div className="editor-page">
      <title>{`${savedTitle} - Folio`}</title>
      {/* Stays on screen while scrolling, so a failed save is never out of sight. */}
      <div className="editor-bar">
        <header className="editor-header">
          <Link to="/" className="back-link">
            Documents
          </Link>
          <input
            className="title-input"
            aria-label="Document title"
            value={title}
            maxLength={TITLE_MAX_LENGTH}
            readOnly={!canEdit}
            onChange={(event) => changeTitle(event.target.value)}
            onBlur={() => setTitle(savedTitle)}
            onKeyDown={(event) => event.key === "Enter" && editor.commands.focus()}
          />
          {canEdit ? (
            <SaveStatus state={state} onRetry={() => queue.flush()} />
          ) : (
            <span className="save-status">View only</span>
          )}
          {document.role === "owner" ? (
            <button type="button" className="button primary" onClick={() => setIsSharing(true)}>
              Share
            </button>
          ) : (
            <span className="owner-name">Owned by {document.ownerName}</span>
          )}
        </header>
        {canEdit && <Toolbar editor={editor} />}
        {state.status === "error" && <InlineError message={state.message} />}
      </div>

      <main className="paper">
        <EditorContent editor={editor} />
      </main>

      {isSharing && (
        <ShareDialog document={{ ...document, title: savedTitle }} onClose={() => setIsSharing(false)} />
      )}
      {state.status === "conflict" && (
        <ConflictDialog
          latest={state.latest}
          onLoadLatest={() => onReplace(state.latest)}
          onKeepMine={() => queue.keepMine({ title: savedTitle, contentHtml: editor.getHTML() })}
        />
      )}
      <LeaveGuard queue={queue} />
    </div>
  );
}

interface ConflictDialogProps {
  latest: FolioDocument;
  onLoadLatest: () => void;
  onKeepMine: () => void;
}

/** Makes the user choose a version after a 409. It cannot be dismissed, so nothing is lost silently. */
function ConflictDialog({ latest, onLoadLatest, onKeepMine }: ConflictDialogProps) {
  return (
    <Modal title="This document has a newer version">
      <p>{latest.updatedByName} saved changes while you were editing. Choose which version to continue with.</p>
      <div className="choices">
        <button type="button" onClick={onLoadLatest}>
          <strong>Load latest</strong>
          <span>
            Open the version {latest.updatedByName} saved ({formatSavedTime(latest.updatedAt)}). Your unsaved
            changes are dropped.
          </span>
        </button>
        <button type="button" onClick={onKeepMine}>
          <strong>Keep mine</strong>
          <span>Save what is on your screen. It replaces the version {latest.updatedByName} saved.</span>
        </button>
      </div>
    </Modal>
  );
}

/** Saves waiting edits before leaving the page, and asks what to do if that save fails. */
function LeaveGuard({ queue }: { queue: AutosaveQueue }) {
  const blocker = useBlocker(() => queue.getState().status !== "saved");
  const [hasFailed, setHasFailed] = useState(false);

  useEffect(() => {
    if (blocker.state !== "blocked" || hasFailed) return;
    void queue.flush().then((isSaved) => {
      if (isSaved) blocker.proceed();
      // The conflict dialog is already asking the user what to do.
      else if (queue.getState().status === "conflict") blocker.reset();
      else setHasFailed(true);
    });
  }, [blocker, hasFailed, queue]);

  if (blocker.state !== "blocked" || !hasFailed) return null;
  const stay = () => {
    setHasFailed(false);
    blocker.reset();
  };
  return (
    <Modal title="Your last changes are not saved" onClose={stay}>
      <p>Folio couldn't save them. If you leave now, they will be lost.</p>
      <div className="button-row">
        <button type="button" className="button danger" onClick={() => blocker.proceed()}>
          Leave without saving
        </button>
        <button type="button" className="button primary" onClick={stay}>
          Stay
        </button>
      </div>
    </Modal>
  );
}
