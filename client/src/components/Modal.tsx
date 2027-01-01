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
  const titleRef = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  const mustChoose = !onClose;

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    // A forced choice can appear while the user is typing. The browser would focus the first
    // button, and the next Space or Enter would press it, so the title gets the focus instead.
    if (mustChoose) titleRef.current?.focus();
    return () => dialog?.close();
  }, [mustChoose]);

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
      onKeyDown={(event) => event.key === "Escape" && mustChoose && event.preventDefault()}
    >
      <h2 id={titleId} ref={titleRef} tabIndex={-1}>
        {title}
      </h2>
      {children}
    </dialog>
  );
}
