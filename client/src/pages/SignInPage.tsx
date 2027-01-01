/** Mock sign-in: pick one of the seeded users. There are no passwords. */
import { useEffect, useState } from "react";
import type { User } from "../../../shared/types";
import { api, errorMessage } from "../api";
import { InlineError, Loading } from "../components/Feedback";

export function SignInPage({ onSignIn }: { onSignIn: (user: User) => void }) {
  const [users, setUsers] = useState<User[] | null>(null);
  const [busyEmail, setBusyEmail] = useState("");
  const [failure, setFailure] = useState("");

  useEffect(() => {
    api
      .users()
      .then(setUsers)
      .catch((error) => setFailure(errorMessage(error)));
  }, []);

  async function signIn(email: string) {
    setBusyEmail(email);
    setFailure("");
    try {
      onSignIn((await api.signIn(email)).user);
    } catch (error) {
      setFailure(errorMessage(error));
      setBusyEmail("");
    }
  }

  return (
    <main className="sign-in">
      <div className="sign-in-sheet">
        <title>Sign in - Folio</title>
        <span className="wordmark">Folio</span>
        <h1>Sign in</h1>
        <p>Choose a demo account. There are no passwords.</p>
        <InlineError message={failure} />
        {!users && !failure && <Loading label="Loading users" />}
        <ul className="user-list">
          {users?.map((user) => (
            <li key={user.id}>
              <button type="button" disabled={busyEmail !== ""} onClick={() => signIn(user.email)}>
                <strong>{user.name}</strong>
                <span className="muted">{busyEmail === user.email ? "Signing in..." : user.email}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
