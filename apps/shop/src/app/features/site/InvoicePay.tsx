// Order page › an invoice's card pay link (/track?invoicePay=<link>): the shop's stockroom invoice or settle-up, paid on
// the shop's own card page. The server keeps the amount (functions/invoicePay.js); this page only asks it for a card page.
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { functionFetch } from "../../lib/functionsBase";
import { getCopy } from "./storeCopy";
import { onPageRestored } from "./stripeLifecycle";

type View = { label: string; due?: string; amountMinor: number; currency: string; paid: boolean; open: boolean };

async function ask(token: string, op?: "open"): Promise<View & { url?: string; error?: string; code?: string }> {
  const response = await functionFetch("createStripeCheckoutSession", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "invoicePayOpen", token, ...(op ? { op } : {}) }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(String(data.error || "")), { code: data.code, data });
  return data;
}

/** The due day in words, in the shopper's own language. */
const dayWords = (day = "") => (/^\d{4}-\d{2}-\d{2}$/.test(day) ? new Date(`${day}T12:00:00Z`).toLocaleDateString(document.documentElement.lang || undefined, { timeZone: "UTC", year: "numeric", month: "long", day: "numeric" }) : "");

export function InvoicePay({ token, design }: { token: string; design: any }) {
  const [view, setView] = useState<View | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "opening" | "missing" | "unread">("loading");
  const [failed, setFailed] = useState("");
  const [tries, setTries] = useState(0);
  // Back from the card page with the browser's Back button: the button works again.
  useEffect(() => onPageRestored(window, () => setState((now) => (now === "opening" ? "ready" : now))), []);
  useEffect(() => {
    let cancelled = false;
    ask(token).then((v) => { if (!cancelled) { setView(v); setState("ready"); } })
      // Only a link the server doesn't know is closed; anything else (no connection, too many tries) can be tried again.
      .catch((err) => { if (!cancelled) setState(err?.code === "not_found" ? "missing" : "unread"); });
    return () => { cancelled = true; };
  }, [token, tries]);
  if (state === "loading") return null;
  const amount = view ? new Intl.NumberFormat(undefined, { style: "currency", currency: view.currency }).format(view.amountMinor / 100) : "";
  const vars = { label: view?.label || "", amount };
  const words = state === "unread" ? getCopy(design, "makerFailed") : getCopy(design, "trackInvoiceClosed");
  const due = dayWords(view?.due);
  const known = state === "ready" || state === "opening";
  const canPay = known && !!view && view.open && !view.paid;
  const pay = async () => {
    if (state === "opening") return;
    setState("opening");
    setFailed("");
    try {
      const opened = await ask(token, "open");
      if (opened.url) { window.location.href = opened.url; return; }
      setView(opened);
      setState("ready");
    } catch (err: any) {
      setFailed(err?.code && err?.message ? err.message : getCopy(design, "trackPayError"));
      setState("ready");
    }
  };
  const opening = state === "opening";
  return (
    <div className="max-w-xl mx-auto" data-studio-target="copy:Order tracking" data-studio-label="Invoice payment">
      <div role="status" className="fm-track-card p-6 sm:p-10">
        {canPay ? <>
          <p translate="no" className="fm-muted mb-3">{getCopy(design, "trackInvoiceText", vars)}</p>
          <h1 translate="no" className="fm-track-display text-5xl sm:text-6xl" style={{ overflowWrap: "anywhere" }}>{amount}</h1>
          {due && <p className="mt-3">{getCopy(design, "trackInvoiceDue", { date: due })}</p>}
          <button type="button" onClick={pay} disabled={opening} className="fm-track-btn w-full mt-8">
            {opening && <Loader2 size={16} className="animate-spin" aria-hidden="true" />} {getCopy(design, opening ? "trackPayOpening" : "trackInvoicePayCard")}
          </button>
          <p className="fm-muted text-sm text-center mt-4">{getCopy(design, "trackInvoiceSecure")}</p>
          {failed && <p role="alert" className="mt-4"><strong>{failed}</strong></p>}
        </> : known && view?.paid ? <>
          <h1 translate="no" className="fm-track-display text-3xl sm:text-4xl">{getCopy(design, "trackInvoicePaid", vars)}</h1>
          <p translate="no" className="fm-muted mt-3">{amount}</p>
        </> : <>
          <h1 className="text-lg leading-7">{words}</h1>
          {state === "unread" && <button type="button" onClick={() => { setState("loading"); setTries((n) => n + 1); }} className="fm-track-btn mt-6">{getCopy(design, "makerRetry")}</button>}
        </>}
      </div>
    </div>
  );
}
