import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { TelegramLoginWidget, type TelegramLoginData } from "../../../client/components/TelegramLoginWidget";

type Session = { enabled: boolean; authenticated: boolean; firstName: string | null };
type AuthContextValue = { session: Session | null; error: string; refresh: () => Promise<void> };
const AuthContext = createContext<AuthContextValue | null>(null);

export function InstructorAuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    const response = await fetch("/api/auth/session", { cache: "no-store" });
    if (!response.ok) throw new Error("Не вдалося перевірити вхід.");
    const value: unknown = await response.json();
    if (!value || typeof value !== "object" || !("enabled" in value) ||
        typeof value.enabled !== "boolean" || !("authenticated" in value) ||
        typeof value.authenticated !== "boolean" || !("firstName" in value) ||
        (value.firstName !== null && typeof value.firstName !== "string")) {
      throw new Error("Сервер повернув некоректний стан входу.");
    }
    setSession({ enabled: value.enabled, authenticated: value.authenticated, firstName: value.firstName });
  }, []);

  useEffect(() => {
    void refresh().catch((err: unknown) => setError(err instanceof Error ? err.message : "Не вдалося перевірити вхід."));
  }, [refresh]);

  return <AuthContext.Provider value={{ session, error, refresh }}>{children}</AuthContext.Provider>;
}

export function useInstructorAuth() {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error("InstructorAuthProvider is missing.");
  return auth;
}

export function InstructorLogin() {
  const { session, error: sessionError, refresh } = useInstructorAuth();
  const [challenge, setChallenge] = useState("");
  const [bot, setBot] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function begin() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/auth/challenge", { method: "POST" });
      const result: unknown = await response.json();
      if (!response.ok || !result || typeof result !== "object" || !("challenge" in result) ||
          typeof result.challenge !== "string" || !("botUsername" in result) || typeof result.botUsername !== "string") {
        throw new Error("Не вдалося підготувати вхід через Telegram.");
      }
      setChallenge(result.challenge);
      setBot(result.botUsername);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не вдалося підготувати вхід.");
    } finally {
      setBusy(false);
    }
  }

  async function complete(auth: TelegramLoginData) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/auth/telegram", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ challenge, auth })
      });
      const result: unknown = await response.json();
      if (!response.ok) {
        throw new Error(result && typeof result === "object" && "error" in result && typeof result.error === "string"
          ? result.error : "Не вдалося увійти через Telegram.");
      }
      setChallenge("");
      await refresh();
    } catch (err) {
      setChallenge("");
      setError(err instanceof Error ? err.message : "Не вдалося увійти через Telegram.");
    } finally {
      setBusy(false);
    }
  }

  if (sessionError) return <p className="ins-form-error" role="alert">{sessionError}</p>;
  if (!session) return <p role="status">Перевіряємо вхід…</p>;
  if (session.authenticated) return null;
  return <section className="ins-form-section">
    <h2>Увійди через Telegram</h2>
    <p>Це дозволить повернутися до своєї анкети й редагувати її.</p>
    {!session.enabled ? <p role="alert">Вхід через Telegram тимчасово недоступний.</p>
      : challenge ? <TelegramLoginWidget botUsername={bot} onAuth={(user) => void complete(user)}
        onError={() => { setChallenge(""); setError("Не вдалося завантажити Telegram."); }} />
        : <button className="ins-button ins-button--primary" type="button" disabled={busy} onClick={() => void begin()}>Увійти через Telegram</button>}
    {error && <p className="ins-form-error" role="alert">{error}</p>}
  </section>;
}
