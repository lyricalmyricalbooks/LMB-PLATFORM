// Signing in: an email address, then the six-digit code that was sent to it, or Google. One box for the account page and
// the panel (SignInPanel.tsx). Codes are made and checked by the server (functions/signInCodes.js); the right one gives
// back Firebase's own one-time link, which signs this browser in to the same account an emailed link always did.
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { GoogleAuthProvider, onAuthStateChanged, signInWithEmailLink, signInWithPopup } from "firebase/auth";
import { Loader2 } from "lucide-react";
import toast from "react-hot-toast";
import { auth, googleProvider } from "../../../../lib/firebase";
import { inEditorPreview } from "../../../lib/trackingGuard";
import { activeLanguageFromPath } from "../shopLanguage";
import { getCopy } from "../storeCopy";
import { regionProps } from "../storefrontRegions";
import { checkSignInCode, codeDigits, sendSignInCode, SignInProblem, type CodeProblem } from "./signInCode";

/** Seconds before another code can be asked for: long enough for the first to arrive. */
const WAIT = 30;

export function SignInBox({ design, email: known = "", page = false, close, onSignedIn }: { design: any; email?: string; page?: boolean; close?: ReactNode; onSignedIn?: () => void }) {
  const [email, setEmail] = useState(known);
  const [sent, setSent] = useState<{ id: string; email: string } | null>(null);
  const [code, setCode] = useState("");
  const [problem, setProblem] = useState<CodeProblem | "accountGoogleError" | null>(null);
  const [busy, setBusy] = useState<"send" | "check" | "google" | null>(null);
  const [wait, setWait] = useState(0);
  const field = useRef<HTMLInputElement>(null);
  const done = useRef(false);
  const problemId = useId();
  const copy = (key: string, vars?: Record<string, string | number>) => getCopy(design, key, vars);

  // Signed in by any route (this box, or another tab): close the panel once.
  const finished = useRef(onSignedIn);
  finished.current = onSignedIn;
  useEffect(() => onAuthStateChanged(auth, u => {
    if (!u || done.current || inEditorPreview()) return;
    done.current = true;
    finished.current?.();
  }), []);
  useEffect(() => { if (sent) field.current?.focus(); }, [sent]);
  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  async function run(kind: "send" | "check" | "google", work: () => Promise<void>, otherwise: CodeProblem | "accountGoogleError") {
    if (busy || inEditorPreview()) return;
    setBusy(kind);
    setProblem(null);
    try { await work(); } catch (err: any) {
      // Closing the Google window is the shopper's own choice, not an error.
      if (err?.code === "auth/popup-closed-by-user" || err?.code === "auth/cancelled-popup-request") return;
      if (!(err instanceof SignInProblem)) console.error(err);
      setProblem(err instanceof SignInProblem ? err.copyKey : otherwise);
      if (kind === "check") { setCode(""); field.current?.focus(); }
    } finally { setBusy(null); }
  }

  const send = (to: string) => run("send", async () => {
    const id = await sendSignInCode(to, activeLanguageFromPath(window.location.pathname, design));
    setCode("");
    setSent({ id, email: to });
    setWait(WAIT);
  }, "accountCodeSendError");

  const check = (digits: string) => run("check", async () => {
    if (!sent) return;
    const link = await checkSignInCode(sent.id, sent.email, digits);
    await signInWithEmailLink(auth, sent.email, link);
    toast.success(copy("accountSignedIn"));
  }, "accountCodeCheckError");

  const google = () => run("google", async () => {
    await signInWithPopup(auth, googleProvider || new GoogleAuthProvider());
    toast.success(copy("accountSignedIn"));
  }, "accountGoogleError");

  function typed(value: string) {
    const digits = codeDigits(value);
    setCode(digits);
    if (problem) setProblem(null);
    if (digits.length === 6 && digits !== code) void check(digits);
  }

  const Heading = page ? "h1" : "h2";
  const says = problem && <p id={problemId} role="alert" className="fm-signin-bad">{copy(problem)}</p>;
  const spin = <Loader2 size={18} className="animate-spin" aria-hidden="true" />;
  const [before, after = ""] = copy("accountCodeText", { email: "\u0000" }).split("\u0000");

  return (
    <div className="fm-signin">
      {sent ? <>
        <div className="fm-signin-top"><Heading id="fm-signin-title">{copy("accountCodeTitle")}</Heading>{close}</div>
        <p role="status">{before}<strong data-clarity-mask="true">{sent.email}</strong>{after}</p>
        <form onSubmit={(e: FormEvent) => { e.preventDefault(); if (code.length === 6) void check(code); else field.current?.focus(); }}>
          <div className="fm-signin-code" data-wrong={problem ? "" : undefined}>
            {Array.from({ length: 6 }, (_, i) => <span key={i} aria-hidden="true" className="fm-track-input" data-now={i === Math.min(code.length, 5) ? "" : undefined}>{code[i] || ""}</span>)}
            <input ref={field} type="text" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]*" aria-label={copy("accountCodeLabel")}
              aria-invalid={problem ? true : undefined} aria-describedby={problem ? problemId : undefined} value={code} onChange={e => typed(e.target.value)} />
          </div>
          {says}
          <button type="submit" disabled={busy !== null} aria-busy={busy === "check"} className="fm-track-btn">{busy === "check" ? spin : null}{copy("accountCodeSubmit")}</button>
        </form>
        <div className="fm-signin-links">
          <button type="button" disabled={busy !== null || wait > 0} onClick={() => send(sent.email)} className="fm-acct-u">{wait > 0 ? copy("accountCodeAgainSoon", { seconds: wait }) : copy("accountCodeAgain")}</button>
          <button type="button" onClick={() => { setSent(null); setProblem(null); }} className="fm-acct-u">{copy("accountUseDifferentEmail")}</button>
        </div>
      </> : <>
        <div {...(page ? regionProps("accountIntro") : {})}>
          <div className="fm-signin-top"><Heading id="fm-signin-title">{copy("accountSignInTitle")}</Heading>{close}</div>
          <p className="fm-acct-soft">{copy("accountSubtitle")}</p>
        </div>
        <form onSubmit={(e: FormEvent) => { e.preventDefault(); if (email.trim()) void send(email.trim()); }}>
          <label>{copy("accountSignInLabel")}
            <input type="email" name="email" autoComplete="email" inputMode="email" required data-autofocus={known ? undefined : ""} className="fm-track-input" placeholder={copy("accountEmailPlaceholder")}
              aria-describedby={problem ? problemId : undefined} value={email} onChange={e => setEmail(e.target.value)} />
          </label>
          {says}
          <button type="submit" disabled={busy !== null} aria-busy={busy === "send"} className="fm-track-btn">{busy === "send" ? spin : null}{copy("accountMagicLink")}</button>
        </form>
      </>}
      <div className="fm-signin-or">
        <button type="button" disabled={busy !== null} aria-busy={busy === "google"} onClick={google} className="fm-track-btn fm-track-btn-ghost">{copy("accountGoogle")}</button>
        <p className="fm-acct-soft">{copy("accountCodeStay")}</p>
      </div>
    </div>
  );
}
