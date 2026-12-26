// Email sign-up on the link page (LinkPage.tsx): straight into the shop's newsletter, with the same confirmation email as
// the website's own box (newsletterSignup.ts). Words: Text & labels › Newsletter, unless the owner wrote their own.
import { useId, useState, type FormEvent } from "react";
import { typedEarly } from "../../lib/prerenderedPage";
import { getCopy } from "./storeCopy";
import { isEmailAddress, subscribeNewsletter } from "./newsletterSignup";
import { WelcomeLine } from "./WelcomeLine";

export function LinkSignup({ design, title, note, onJoin }: { design: any; title: string; note: string; onJoin?: () => void }) {
  const [email, setEmail] = useState(typedEarly);
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  const id = useId();
  const c = (key: string) => getCopy(design, key);
  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (!isEmailAddress(email)) { setState("error"); return; }
    setState("busy");
    try { await subscribeNewsletter(email, "link-page"); setState("done"); onJoin?.(); } catch { setState("error"); }
  };
  const words = note || c("newsletterText");
  return (
    <section className="fm-lp-card fm-lp-text">
      <h2>{title || c("newsletterHeading")}</h2>
      <WelcomeLine design={design} />
      {state === "done" ? <p role="status">{c("newsletterSuccess")}</p> : (
        <>
          {words && <p>{words}</p>}
          {/* "dialog": before the page comes alive the browser itself sends nothing, so no email ends up in the address. */}
          <form method="dialog" className="fm-lp-form" onSubmit={send}>
            <input type="email" required autoComplete="email" inputMode="email" value={email} aria-label={c("newsletterPlaceholder")} placeholder={c("newsletterPlaceholder")} aria-invalid={state === "error" || undefined} aria-describedby={state === "error" ? id : undefined} onChange={(e) => { setEmail(e.target.value); if (state === "error") setState("idle"); }} />
            <button type="submit" className="fm-lp-go" disabled={state === "busy"}>{c(state === "busy" ? "newsletterLoading" : "newsletterButton")}</button>
          </form>
          {state === "error" && <p id={id} role="alert">{c("newsletterError")}</p>}
        </>
      )}
    </section>
  );
}
