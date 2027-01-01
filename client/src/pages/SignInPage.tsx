/** Mock sign-in: pick one of the seeded users. There are no passwords. */
import { useEffect, useState } from "react";
import type { User } from "../../../shared/types";
import { api, errorMessage } from "../api";
import { Brand } from "../components/Brand";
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
      <title>Sign in - Folio</title>
      <Brand />
      <h1>Write together, without losing a word.</h1>
      <p className="muted">This is a demo. Pick a user to sign in. No password is needed.</p>
      <InlineError message={failure} />
      {!users && !failure && <Loading label="Loading users" />}
      <ul className="user-list">
        {users?.map((user) => (
          <li key={user.id}>
            <button type="button" disabled={busyEmail !== ""} onClick={() => signIn(user.email)}>
              <span className="avatar" aria-hidden>
                {user.name[0]}
              </span>
              <span>
                <strong>{user.name}</strong>
                <span className="muted">{user.email}</span>
              </span>
              <span className="sign-in-label">{busyEmail === user.email ? "Signing in..." : "Sign in"}</span>
            </button>
          </li>
        ))}
      </ul>
    </main>
  );
}
