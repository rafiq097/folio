/** Top of the app: shows sign-in or the pages, and shares the signed-in user with all of them. */
import { createContext, useContext, useEffect, useState } from "react";
import { createBrowserRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import type { User } from "../../shared/types";
import { api, errorMessage } from "./api";
import { ErrorState, Loading } from "./components/Feedback";
import { EditorPage } from "./pages/EditorPage";
import { HomePage } from "./pages/HomePage";
import { SignInPage } from "./pages/SignInPage";

interface Session {
  user: User;
  signOut: () => Promise<void>;
}

const SessionContext = createContext<Session | null>(null);

/** The signed-in user. Only for components inside the router, which renders after sign-in. */
export function useSession(): Session {
  const session = useContext(SessionContext);
  if (!session) throw new Error("useSession was called outside a signed-in page.");
  return session;
}

const router = createBrowserRouter([
  { path: "/", element: <HomePage /> },
  { path: "/documents/:documentId", element: <EditorPage /> },
  { path: "*", element: <ErrorState title="Page not found" message="This address does not match any page." /> },
]);

/** Checks the session once, then renders. Signing in keeps the address, so shared links still open. */
export function App() {
  const [user, setUser] = useState<User | null>(null);
  const [isChecking, setIsChecking] = useState(true);
  const [failure, setFailure] = useState("");

  useEffect(() => {
    api
      .session()
      .then((session) => setUser(session.user))
      .catch((error) => setFailure(errorMessage(error)))
      .finally(() => setIsChecking(false));
  }, []);

  /** Ends the session and returns to the home address, so the next user starts there. */
  async function signOut() {
    await api.signOut();
    await router.navigate("/");
    setUser(null);
  }

  if (isChecking) return <Loading label="Opening Folio" />;
  if (failure) return <ErrorState title="Folio could not start" message={failure} />;
  if (!user) return <SignInPage onSignIn={setUser} />;
  return (
    <SessionContext value={{ user, signOut }}>
      <RouterProvider router={router} />
    </SessionContext>
  );
}
