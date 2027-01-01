/** Dialog built on the browser's own <dialog>, which handles focus and the Escape key. */
import { useEffect, useId, useRef, type ReactNode } from "react";

interface ModalProps {
  title: string;
  /** Called on Escape. Leave out when the user must choose one of the buttons. */
  onClose?: () => void;
  children: ReactNode;
}

/** Opens on mount. The parent closes it by no longer rendering it. */
export function Modal({ title, onClose, children }: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className="modal"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose?.();
      }}
      // Browsers close a dialog on a second Escape even when cancel is prevented.
      onKeyDown={(event) => event.key === "Escape" && !onClose && event.preventDefault()}
    >
      <h2 id={titleId}>{title}</h2>
      {children}
    </dialog>
  );
}
