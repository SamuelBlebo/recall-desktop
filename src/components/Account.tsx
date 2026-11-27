import { useState } from "react";
import { cloudConfigured } from "../lib/cloud/config";
import { syncLabel, useSync } from "../lib/cloud/status";
import { isDesktop } from "../lib/persist";
import { toast } from "../lib/toast";
import { Icon } from "./ui";

const auth = () => import("../lib/cloud/auth");

/** Password box with a show/hide button. */
function PasswordInput({ value, onChange, autoComplete }: { value: string; onChange: (v: string) => void; autoComplete: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="pwbox">
      <input className="input" type={show ? "text" : "password"} autoComplete={autoComplete} value={value} onChange={(e) => onChange(e.target.value)} />
      <button type="button" className="pweye" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"} title={show ? "Hide password" : "Show password"}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" />
          {show && <path d="M4 4l16 16" />}
        </svg>
      </button>
    </div>
  );
}

const GoogleMark = () => (
  <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
    <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
    <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
    <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
  </svg>
);

/** Email/password sign-in or sign-up (plus Google on the web). Signing in turns on sync. */
export function SignInForm({ initialMode = "signin" }: { initialMode?: "signin" | "signup" }) {
  const [mode, setMode] = useState(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const signup = mode === "signup";

  const run = (f: (a: Awaited<ReturnType<typeof auth>>) => Promise<unknown>) => async () => {
    setBusy(true);
    setErr("");
    const a = await auth();
    try {
      await f(a);
    } catch (e) {
      setErr(a.authError(e));
    } finally {
      setBusy(false);
    }
  };
  const emailOk = /\S+@\S+\.\S+/.test(email);
  const ok = emailOk && password.length >= 6;
  const submit = run((a) => (signup ? a.signUpEmail(email.trim(), password) : a.signInEmail(email.trim(), password)));

  return (
    <form className="authform" onSubmit={(e) => (e.preventDefault(), ok && submit())}>
      <div className="seg" role="tablist">
        <button type="button" role="tab" aria-selected={!signup} className={!signup ? "on" : ""} onClick={() => (setMode("signin"), setErr(""))}>Sign in</button>
        <button type="button" role="tab" aria-selected={signup} className={signup ? "on" : ""} onClick={() => (setMode("signup"), setErr(""))}>Create account</button>
      </div>
      {!isDesktop() && (
        <>
          <button className="btn ghost wide gbtn" type="button" disabled={busy} onClick={run((a) => a.signInGoogle())}><GoogleMark />Continue with Google</button>
          <div className="or"><span>or with email</span></div>
        </>
      )}
      <label className="f">Email</label>
      <input className="input" type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
      <div className="row" style={{ justifyContent: "space-between", alignItems: "baseline" }}>
        <label className="f">Password</label>
        {!signup && (
          <button className="linkbtn" type="button" disabled={busy || !emailOk}
            title={emailOk ? "" : "Enter your email first"}
            onClick={run(async (a) => (await a.resetPassword(email.trim()), toast("Password reset email sent. Check your inbox.")))}>
            Forgot password?
          </button>
        )}
      </div>
      <PasswordInput value={password} onChange={setPassword} autoComplete={signup ? "new-password" : "current-password"} />
      {signup && <p className="psub small" style={{ marginTop: 6 }}>At least 6 characters.</p>}
      {err && <p className="autherr">{err}</p>}
      <button className="btn pri wide" type="submit" style={{ marginTop: 16 }} disabled={busy || !ok}>
        {busy ? "Please wait…" : signup ? "Create account" : "Sign in"}
      </button>
    </form>
  );
}

/** Settings card: who you're signed in as and whether sync is working. */
export function SyncCard() {
  const s = useSync();
  if (!cloudConfigured()) return null;
  return (
    <div className="card pad mt">
      <p className="ptitle" style={{ fontSize: 15 }}>Cloud sync</p>
      {s.state === "signedOut" || s.state === "off" ? (
        <>
          <p className="psub small">Sign in to keep your cards in sync between this {isDesktop() ? "PC" : "browser"}, the desktop app and the web version. Each person gets their own account. Cards already on this {isDesktop() ? "PC" : "browser"} go into the first account that signs in here.</p>
          <SignInForm />
        </>
      ) : (
        <>
          <p className="psub small">Signed in as <b>{s.email}</b> · {syncLabel(s)}</p>
          <p className="psub small">Signing out saves your changes to your account and removes your cards from this {isDesktop() ? "PC" : "browser"}, so someone else can sign in here. They come back when you sign in again.</p>
          {s.error && <p className="psub small" style={{ color: "var(--again)" }}>{s.error}</p>}
          <div className="row" style={{ marginTop: 8 }}>
            <SignOutButton />
          </div>
        </>
      )}
    </div>
  );
}

export function SignOutButton({ compact }: { compact?: boolean }) {
  const [busy, setBusy] = useState(false);
  const leave = async () => {
    setBusy(true);
    try {
      await (await auth()).signOut(); // reloads the app once this device is cleared
    } catch (e) {
      toast(String((e as Error)?.message || e), 6000);
      setBusy(false);
    }
  };
  if (compact)
    return <button className="btn sm ghost signout" disabled={busy} onClick={leave} title="Sign out" aria-label="Sign out"><Icon name="logout" size={16} /></button>;
  return <button className="btn" disabled={busy} onClick={leave}>{busy ? "Saving and signing out…" : "Sign out"}</button>;
}

/** Full-screen sign-in shown on the web version until you sign in (or choose to stay local). */
export function WebSignIn({ onSkip }: { onSkip: () => void }) {
  return (
    <div className="authpage">
      <section className="authhero">
        <div className="logo"><i />recall<em>csv</em></div>
        <div>
          <h1>Remember what you study.</h1>
          <p>Flashcards that come back right before you forget them, so you learn more in less time.</p>
          <ul>
            <li><b>Smart reviews.</b> Recall CSV schedules every card for you.</li>
            <li><b>Bring your notes.</b> Type cards, or let AI turn your slides into a CSV and import it.</li>
            <li><b>Everywhere.</b> Your decks sync across phone, laptop and desktop.</li>
          </ul>
        </div>
        <p className="small">Your cards are private to your account.</p>
      </section>
      <section className="authside">
        <div className="authcard">
          <div className="logo mobonly"><i />recall<em>csv</em></div>
          <h2>Welcome</h2>
          <p className="psub" style={{ marginBottom: 18 }}>Sign in, or create a free account to get started.</p>
          <SignInForm />
          <button className="linkbtn" style={{ marginTop: 18 }} onClick={onSkip}>Use without an account (saved in this browser only)</button>
        </div>
      </section>
    </div>
  );
}
