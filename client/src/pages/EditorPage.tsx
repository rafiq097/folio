/** Loads one document from the address and opens it in the editor. */
import { useEffect, useState } from "react";
import { useParams } from "react-router";
import type { FolioDocument } from "../../../shared/types";
import { ApiError, api, errorMessage } from "../api";
import { ErrorState, Loading } from "../components/Feedback";
import { DocumentEditor } from "../editor/DocumentEditor";

export function EditorPage() {
  const { documentId = "" } = useParams();
  const [document, setDocument] = useState<FolioDocument | null>(null);
  const [failure, setFailure] = useState<{ title: string; message: string } | null>(null);

  useEffect(() => {
    let isCurrent = true;
    setDocument(null);
    setFailure(null);
    api
      .getDocument(documentId)
      .then((loaded) => isCurrent && setDocument(loaded))
      .catch((error) => {
        if (!isCurrent) return;
        const isMissing = error instanceof ApiError && error.code === "not_found";
        setFailure({
          title: isMissing ? "Document not found" : "The document did not load",
          message: errorMessage(error),
        });
      });
    return () => {
      isCurrent = false;
    };
  }, [documentId]);

  if (failure) return <ErrorState {...failure} />;
  if (!document) return <Loading label="Opening document" />;
  // A new key rebuilds the editor, so "load latest" also resets undo history and autosave.
  return <DocumentEditor key={`${document.id}:${document.version}`} document={document} onReplace={setDocument} />;
}
