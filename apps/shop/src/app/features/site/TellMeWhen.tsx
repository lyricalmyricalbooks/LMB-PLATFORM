// "Tell me when" (openingDay.ts): any button or link that leads to #tell-me-when opens this small window, so every starter's
// opening keeps its own look. The email goes to the shop's newsletter list, the same way as every sign-up on the website.
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { X } from "lucide-react";
import { TELL_ME_WHEN } from "./openingDay";
import { isEmailAddress, subscribeNewsletter } from "./newsletterSignup";
import { getCopy } from "./storeCopy";

const inPreview = () => new URLSearchParams(window.location.search).get("preview") === "true";

export function TellMeWhen({ design }: { design: any }) {
  const box = useRef<HTMLDialogElement>(null);
  const title = useId(), field = useId();
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "done" | "error">("idle");
  const say = (key: string) => getCopy(design, key);

  useEffect(() => {
    const press = (e: MouseEvent) => {
      const link = (e.target as Element | null)?.closest?.<HTMLAnchorElement>("a[href]");
      // By the address's end: the designer adds its own piece to every link.
      if (link?.hash !== TELL_ME_WHEN || e.defaultPrevented) return;
      e.preventDefault();
      setStatus((s) => (s === "error" ? "idle" : s));
      if (!box.current?.open) box.current?.showModal();
    };
    document.addEventListener("click", press);
    return () => document.removeEventListener("click", press);
  }, []);

  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (status === "sending") return;
    if (!isEmailAddress(email)) { setStatus("error"); return; }
    // The designer shows the thank-you without adding the address to the list.
    if (inPreview()) { setStatus("done"); return; }
    setStatus("sending");
    try { await subscribeNewsletter(email, "opening-day"); setStatus("done"); setEmail(""); }
    catch { setStatus("error"); }
  };

  return (
    <dialog ref={box} aria-labelledby={title} className="fm-tell" data-studio-target="copy:Before your first products" data-studio-label="“Tell me when” window"
      onClick={(e) => { if (e.target === box.current) box.current?.close(); }}>
      <div className="fm-tell-in">
        <button type="button" className="fm-tell-close" aria-label={say("openingBoxClose")} onClick={() => box.current?.close()}><X size={20} aria-hidden="true" /></button>
        <h2 id={title} className="fm-tell-title">{say("openingBoxTitle")}</h2>
        {status === "done" ? <p role="status">{say("newsletterSuccess")}</p> : <>
          {say("openingBoxLine") && <p>{say("openingBoxLine")}</p>}
          <form onSubmit={send} noValidate>
            <label htmlFor={field} className="sr-only">{say("newsletterPlaceholder")}</label>
            <input id={field} type="email" autoComplete="email" autoFocus value={email} placeholder={say("newsletterPlaceholder")} aria-invalid={status === "error" || undefined}
              onChange={(e) => { setEmail(e.target.value); if (status === "error") setStatus("idle"); }} />
            <button type="submit" disabled={status === "sending"} className="store-btn-primary">{say("openingButton")}</button>
          </form>
          {status === "error" && <p role="alert" className="fm-tell-wrong">{say("newsletterError")}</p>}
        </>}
      </div>
    </dialog>
  );
}
