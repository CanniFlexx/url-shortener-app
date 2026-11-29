import { useCallback, useEffect, useState } from "react";
import { AuthPage } from "./components/AuthPage";
import { Dashboard } from "./components/Dashboard";
import { ToastProvider, useToast } from "./components/Toast";
import { clearSession, loadSession, saveSession, sessionFromToken, type Session } from "./session";

const MAX_TIMEOUT = 2 ** 31 - 1;

function Root() {
  const [session, setSession] = useState<Session | null>(loadSession);
  const notify = useToast();

  const signIn = useCallback((token: string) => {
    const next = sessionFromToken(token);
    saveSession(next);
    setSession(next);
  }, []);

  const signOut = useCallback(
    (reason?: string) => {
      clearSession();
      setSession(null);
      if (reason) notify(reason, "error");
    },
    [notify],
  );

  // Log out automatically when the JWT expires.
  useEffect(() => {
    if (!session?.expiresAt) return;
    const delay = Math.min(Math.max(session.expiresAt - Date.now(), 0), MAX_TIMEOUT);
    const id = setTimeout(() => signOut("Your session expired. Please log in again."), delay);
    return () => clearTimeout(id);
  }, [session, signOut]);

  return session ? <Dashboard session={session} onSignOut={signOut} /> : <AuthPage onSignedIn={signIn} />;
}

export default function App() {
  return (
    <ToastProvider>
      <Root />
    </ToastProvider>
  );
}
