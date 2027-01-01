/** The visible save status in the editor header, with a retry button after a failure. */
import { Check, CircleAlert, LoaderCircle } from "lucide-react";
import type { SaveState } from "./autosave";

export function SaveStatus({ state, onRetry }: { state: SaveState; onRetry: () => void }) {
  const hasFailed = state.status === "error" || state.status === "conflict";
  return (
    <div className={`save-status ${hasFailed ? "failed" : ""}`}>
      <span role="status">
        {state.status === "saving" && <LoaderCircle className="spinner" aria-hidden />}
        {state.status === "saved" && <Check aria-hidden />}
        {hasFailed && <CircleAlert aria-hidden />}
        {state.status === "saving" ? "Saving..." : hasFailed ? "Couldn't save" : "Saved"}
      </span>
      {state.status === "error" && (
        <button type="button" className="button small" onClick={onRetry}>
          Retry
        </button>
      )}
    </div>
  );
}
