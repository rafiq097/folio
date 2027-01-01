/**
 * Autosave without any React: waits for a pause in typing, sends one save at a time and tracks
 * the document version. Used by DocumentEditor and tested in tests/autosave.test.ts.
 */
import type { DocumentChanges, FolioDocument } from "../../../shared/types";
import { ApiError, errorMessage } from "../api";

/** How long typing must pause before a save is sent. */
export const AUTOSAVE_DELAY_MS = 800;

export type SaveState =
  | { status: "saved" }
  | { status: "saving" }
  | { status: "error"; message: string }
  | { status: "conflict"; latest: FolioDocument };

type SaveFunction = (baseVersion: number, changes: DocumentChanges) => Promise<FolioDocument>;

/** Queues edits to one open document and saves them in order. */
export class AutosaveQueue {
  private state: SaveState = { status: "saved" };
  private pending: DocumentChanges | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private running: Promise<boolean> | null = null;
  private readonly listeners = new Set<() => void>();

  constructor(
    private version: number,
    private readonly save: SaveFunction,
  ) {}

  /** Current state. An arrow function so React's useSyncExternalStore can call it directly. */
  getState = (): SaveState => this.state;

  /** Calls the listener on every state change and returns a function that stops it. */
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  /** Adds an edit. After a conflict it only waits, because the user must choose a version first. */
  queue(changes: DocumentChanges): void {
    this.pending = { ...this.pending, ...changes };
    if (this.state.status === "conflict") return;
    this.setState({ status: "saving" });
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.flush(), AUTOSAVE_DELAY_MS);
  }

  /** Saves right away. Resolves to true when nothing is left unsaved. */
  flush(): Promise<boolean> {
    this.stopTimer();
    if (this.state.status === "conflict") return Promise.resolve(false);
    this.running ??= this.sendPending().finally(() => {
      this.running = null;
    });
    return this.running;
  }

  /** Conflict choice "keep mine": saves the user's full version on top of the one they were shown. */
  keepMine(changes: Required<DocumentChanges>): Promise<boolean> {
    if (this.state.status === "conflict") this.version = this.state.latest.version;
    this.pending = changes;
    this.setState({ status: "saving" });
    return this.flush();
  }

  /** Cancels a waiting save. Called when the editor closes. */
  stopTimer(): void {
    clearTimeout(this.timer);
    this.timer = undefined;
  }

  /** Sends saves one after another. Edits made meanwhile wait for their own pause in typing. */
  private async sendPending(): Promise<boolean> {
    while (this.pending && !this.timer) {
      const sent = this.pending;
      this.pending = null;
      this.setState({ status: "saving" });
      try {
        this.version = (await this.save(this.version, sent)).version;
      } catch (error) {
        // Put the failed edit back, under anything typed since, so nothing is lost.
        this.pending = { ...sent, ...(this.pending as DocumentChanges | null) };
        this.stopTimer();
        this.setState(
          error instanceof ApiError && error.latest
            ? { status: "conflict", latest: error.latest }
            : { status: "error", message: errorMessage(error) },
        );
        return false;
      }
    }
    if (this.pending) return false;
    this.setState({ status: "saved" });
    return true;
  }

  private setState(state: SaveState): void {
    this.state = state;
    this.listeners.forEach((listener) => listener());
  }
}
