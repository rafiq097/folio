/** Owner-only dialog to share a document, change roles and remove access. */
import { X } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import type { FolioDocument, Share, ShareRole } from "../../../shared/types";
import { useSession } from "../App";
import { api, errorMessage } from "../api";
import { InlineError, Loading } from "../components/Feedback";
import { Modal } from "../components/Modal";

interface RoleSelectProps {
  label: string;
  value: ShareRole;
  disabled: boolean;
  onChange: (role: ShareRole) => void;
}

/** Picks viewer or editor. */
function RoleSelect({ label, value, disabled, onChange }: RoleSelectProps) {
  return (
    <select
      aria-label={label}
      value={value}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value as ShareRole)}
    >
      <option value="viewer">Viewer</option>
      <option value="editor">Editor</option>
    </select>
  );
}

export function ShareDialog({ document, onClose }: { document: FolioDocument; onClose: () => void }) {
  const { user: owner } = useSession();
  const [shares, setShares] = useState<Share[] | null>(null);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<ShareRole>("viewer");
  const [isBusy, setIsBusy] = useState(false);
  const [failure, setFailure] = useState("");

  useEffect(() => {
    api
      .listShares(document.id)
      .then(setShares)
      .catch((error) => setFailure(errorMessage(error)));
  }, [document.id]);

  /** Runs one change and shows the new list. Returns false when it failed. */
  async function change(action: () => Promise<Share[]>): Promise<boolean> {
    setIsBusy(true);
    setFailure("");
    try {
      setShares(await action());
      return true;
    } catch (error) {
      setFailure(errorMessage(error));
      return false;
    } finally {
      setIsBusy(false);
    }
  }

  async function addPerson(event: FormEvent) {
    event.preventDefault();
    if (await change(() => api.share(document.id, email, role))) setEmail("");
  }

  return (
    <Modal title={`Share "${document.title}"`} onClose={onClose}>
      {/* The server validates the email, so its message is shown instead of the browser's. */}
      <form className="share-form" onSubmit={addPerson} noValidate>
        <input
          type="email"
          aria-label="Email to share with"
          placeholder="bob@folio.test"
          autoComplete="off"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <RoleSelect label="Role" value={role} disabled={isBusy} onChange={setRole} />
        <button type="submit" className="button primary" disabled={isBusy}>
          Share
        </button>
      </form>
      <InlineError message={failure} />

      {!shares && !failure && <Loading label="Loading people" />}
      {shares && (
        <ul className="share-list">
          <li>
            <span className="person">
              <strong>{owner.name} (you)</strong>
              <span className="muted">{owner.email}</span>
            </span>
            <span className="muted">Owner</span>
          </li>
          {shares.map(({ user, role: currentRole }) => (
            <li key={user.id}>
              <span className="person">
                <strong>{user.name}</strong>
                <span className="muted">{user.email}</span>
              </span>
              <RoleSelect
                label={`Role for ${user.name}`}
                value={currentRole}
                disabled={isBusy}
                onChange={(newRole) => change(() => api.share(document.id, user.email, newRole))}
              />
              <button
                type="button"
                className="icon-button"
                title="Remove access"
                aria-label={`Remove access for ${user.name}`}
                disabled={isBusy}
                onClick={() => change(() => api.unshare(document.id, user.id))}
              >
                <X aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="button-row">
        <button type="button" className="button" onClick={onClose}>
          Done
        </button>
      </div>
    </Modal>
  );
}
