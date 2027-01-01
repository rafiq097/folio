/** Full-page loading and error messages, plus the inline error line used in forms and dialogs. */
import { LoaderCircle } from "lucide-react";

/** Spinner with a label. */
export function Loading({ label }: { label: string }) {
  return (
    <div className="page-message" role="status">
      <LoaderCircle className="spinner" aria-hidden />
      <p>{label}</p>
    </div>
  );
}

/** Explains a page-level failure and offers the two useful ways out. */
export function ErrorState({ title, message }: { title: string; message: string }) {
  return (
    <main className="page-message">
      <h1>{title}</h1>
      <p>{message}</p>
      <div className="button-row">
        <button type="button" className="button" onClick={() => window.location.reload()}>
          Try again
        </button>
        <a className="button primary" href="/">
          Go to documents
        </a>
      </div>
    </main>
  );
}

/** One error line, read out by screen readers. Renders nothing without a message. */
export function InlineError({ message }: { message: string }) {
  return message ? (
    <p className="inline-error" role="alert">
      {message}
    </p>
  ) : null;
}
