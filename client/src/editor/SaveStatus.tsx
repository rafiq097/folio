/** The visible save status in the editor header, with a retry button after a failure. */
import type { SaveState } from "./autosave";

const STATUS_TEXT: Record<SaveState["status"], string> = {
  saved: "Saved",
  saving: "Saving...",
  error: "Couldn't save",
  conflict: "Couldn't save",
};

/** Plain text on purpose. It changes every few seconds, so a moving icon would distract from writing. */
export function SaveStatus({ state, onRetry }: { state: SaveState; onRetry: () => void }) {
  const hasFailed = state.status === "error" || state.status === "conflict";
  return (
    <div className={hasFailed ? "save-status failed" : "save-status"}>
      <span role="status">{STATUS_TEXT[state.status]}</span>
      {state.status === "error" && (
        <button type="button" className="text-button" onClick={onRetry}>
          Retry
        </button>
      )}
    </div>
  );
}
