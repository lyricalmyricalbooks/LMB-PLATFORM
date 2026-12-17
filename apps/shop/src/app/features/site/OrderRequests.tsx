import { shopTimeZone } from "../../../shared/shopTimeZone";
import { returnLines } from "../../../shared/returnReview";
import { requestedItems } from "../../../shared/returnRequests";

import { orderAccessHeaders } from "../../lib/orderAccessClient";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { functionFetch } from "../../lib/functionsBase";
import { getCopy } from "./storeCopy";
import { regionProps } from "./storefrontRegions";
import { returnDeadline, returnRequestProblem, returnSettings } from "../../../shared/returnRequests";

export function returnTime(iso: string) {
  if (!Number.isFinite(Date.parse(iso))) return "";
  return new Intl.DateTimeFormat(/^fr/i.test(document.documentElement.lang) ? "fr-CA" : "en-CA", {
    timeZone: shopTimeZone(), dateStyle: "long", timeStyle: "long",
  }).format(new Date(iso));
}

const SHIPPED = ["shipped", "out_for_delivery", "delivered", "completed", "picked_up", "collected"];

/**
 * Which request the shopper may make for this order (mirrors functions/customerRequests.js): cancelling
 * before the parcel ships, and a return after it when the press takes returns (`returns`, the saved
 * Settings › Shipping › Returns; off by default) and the window is still open.
 */
export function requestOptions(order: any, returns: any = null, now: number = Date.now()): { cancel: boolean; return: boolean } {
  if (!order) return { cancel: false, return: false };
  const status = String(order.status || "").toLowerCase();
  const payment = String(order.paymentStatus || "").toLowerCase();
  const canReturn = returnRequestProblem(order, returnSettings(returns), now) === null;
  if (status === "cancelled" || status === "refunded" || payment.startsWith("refund")) return { cancel: false, return: false };
  const fulfillment = String(order.fulfillmentStatus || "").toLowerCase();
  const shipped = (Array.isArray(order.partShipments) && order.partShipments.length > 0) || SHIPPED.includes(fulfillment) || SHIPPED.includes(status);
  return { cancel: !shipped, return: canReturn };
}

/** Where the shopper's account order list sends them: the order page's requests box. */
export const REQUESTS_ANCHOR = "order-requests";

export type AccountRequestLine =
  | { kind: "progress"; key: string }
  | { kind: "open"; key: string }
  | { kind: "ask"; cancel: boolean; return: boolean; deadline: string | null };

/**
 * The account's line for one order (self-serve returns): how a return is going, that a request was received, or the
 * buttons to ask, by the same rules as the order page's requests box (requestOptions, the per-shop Take returns switch).
 */
function progressKey(order: any) {
  const progress = order.returnProgress;
  const exchanged = progress.state === "completed" && (progress.exchanged || order.exchanges?.length);
  return exchanged ? "trackReturn_exchanged" : "trackReturn_" + progress.state;
}

export function cancellationUpdate(order: any) {
  const request = order?.customerRequest;
  if (request?.type !== "cancel" || request.status !== "handled" || order.returnProgress) return null;
  return order.status === "cancelled" ? "trackReqCancelled" : "trackReqReviewed";
}

export function requestTimeline(order: any) {
  const request = order?.customerRequest;
  const progress = order?.returnProgress;
  const events: { key: string; time: string }[] = [];
  function add(key: string, time?: string) {
    if (time && Number.isFinite(Date.parse(time))) events.push({ key, time });
  }
  if (request?.type === "return" || (request?.type === "cancel" && !progress)) {
    add("trackReqSubmitted", request.createdAt);
    if (!progress && request.status === "handled") add("trackReqHandled", request.handledAt);
  }
  if (progress) {
    for (const step of ["approved", "received", "inspected"]) {
      add("trackReturnHistory_" + step, progress[step + "At"] || (progress.state === step && progress.updatedAt));
    }
    if (!["approved", "received", "inspected"].includes(progress.state)) add("trackReqUpdated", progress.updatedAt);
  }
  return events.sort((a, b) => Date.parse(a.time) - Date.parse(b.time));
}

export function accountRequestLine(order: any, returns: any = null, now: number = Date.now()): AccountRequestLine | null {
  if (!order) return null;
  const progress = order.returnProgress;
  if (progress?.state) return { kind: "progress", key: progressKey(order) };
  if (order.customerRequest?.status === "open") return { kind: "open", key: order.customerRequest.type === "cancel" ? "trackReqOpenCancel" : "trackReqOpenReturn" };
  const options = requestOptions(order, returns, now);
  if (!options.cancel && !options.return) {
    const key = cancellationUpdate(order);
    return key ? { kind: "progress", key } : null;
  }
  const deadline = options.return ? returnDeadline(order, returnSettings(returns)) : null;
  return { kind: "ask", cancel: options.cancel, return: options.return, deadline };
}

/**
 * "Ask to cancel" on the order-tracking page (until the order ships), and "Ask for a return" after it when
 * the press takes returns. Sends a request the shop answers by email; it never cancels, refunds or restocks
 * anything by itself.
 */
export function OrderRequestBox({ design, order, access, onUpdated, returns = null }: {
  design: any; order: any; access: { email?: string; key?: string }; onUpdated: (order: any) => void; returns?: any;
}) {
  const [type, setType] = useState<"" | "cancel" | "return">("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<Record<number, string>>({});
  const lines = returnLines(order);
  const selectedRows = Object.entries(selected).map(([index, value]) => ({ index: Number(index), quantity: /^\d+$/.test(value) ? Number(value) : 0 }));
  const items = requestedItems(order, selectedRows);
  const invalid = type === "return" && !items;
  const options = requestOptions(order, returns);
  const deadline = options.return ? returnDeadline(order, returnSettings(returns)) : null;
  const open = order?.customerRequest?.status === "open";
  const progress = order?.returnProgress;
  const update = cancellationUpdate(order);
  const events = requestTimeline(order);
  const history = events.length > 0 && <ol className="list-none p-0 space-y-2 text-sm fm-muted">
    {events.map(event => <li key={event.key}>{getCopy(design, event.key)} · <time dateTime={event.time}>{returnTime(event.time)}</time></li>)}
  </ol>;
  if (progress) return <section id={REQUESTS_ANCHOR} {...regionProps("trackingRequests")} className="fm-track-card p-6 sm:p-8 space-y-4">
    <p className="fm-track-mono">{getCopy(design, "trackReturnHeading")}</p>
    <p role="status">{getCopy(design, progressKey(order))}</p>
    {progress.exchanged && progress.replacements?.length > 0 && <ul className="space-y-2">
      {progress.replacements.map((line: { index: number; quantity: number; name: string }) =>
        <li key={line.index}>{line.quantity} × {[order.items?.[line.index]?.title, line.name].filter(Boolean).join(" · ")}</li>)}
    </ul>}
    {progress.instructions && <p className="whitespace-pre-wrap text-sm leading-6">{progress.instructions}</p>}
    {history}
  </section>;
  if (!open && !update && !options.cancel && !options.return) return null;

  const send = async () => {
    if (!type || busy || invalid) return;
    setBusy(true);
    setError("");
    try {
      const response = await functionFetch("createStripeCheckoutSession", {
        method: "POST",
        headers: await orderAccessHeaders(order.id || order.orderId, access.key),
        body: JSON.stringify({ action: "orderRequest", orderId: order.id || order.orderId, email: access.email || order.customer?.email || "", key: access.key || "", type, message, ...(type === "return" ? { returnItems: items } : {}) }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(getCopy(design, body.error === "invalid_items" ? "trackReqInvalidItems" : body.error === "already_shipped" ? "trackReqErrShipped" : body.error === "window_closed" ? "trackReqErrWindow" : body.error === "too_many" ? "trackErrTooMany" : "trackReqError"));
        return;
      }
      setType("");
      setMessage("");
      setSelected({});
      if (body.order) onUpdated(body.order);
    } catch {
      setError(getCopy(design, "trackReqError"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section id={REQUESTS_ANCHOR} {...regionProps("trackingRequests")} className="fm-track-card p-6 sm:p-8 space-y-4">
      <p className="fm-track-mono">{getCopy(design, "trackReqHeading")}</p>
      {update && <p role="status">{getCopy(design, update)}</p>}
      {history}
      {open ? (
        <div><p role="status" className="text-sm leading-6">{getCopy(design, order.customerRequest.type === "cancel" ? "trackReqOpenCancel" : "trackReqOpenReturn")}</p>
          {order.customerRequest.items?.map((row: {index:number; quantity:number}) => <p key={row.index}>{row.quantity} × {[order.items[row.index]?.title, order.items[row.index]?.variantName].filter(Boolean).join(" · ")}</p>)}
        </div>
      ) : !options.cancel && !options.return ? null : !type ? (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-3">
            {options.cancel && <button type="button" className="fm-track-btn fm-track-btn-ghost" onClick={() => setType("cancel")}>{getCopy(design, "trackReqCancel")}</button>}
            {options.return && <button type="button" className="fm-track-btn fm-track-btn-ghost" onClick={() => setType("return")}>{getCopy(design, "trackReqReturn")}</button>}
          </div>
          {deadline && <p className="text-sm leading-6 fm-muted">{getCopy(design, "trackReqReturnUntil").replace("{date}", returnTime(deadline))}</p>}
        </div>
      ) : (
        <div className="space-y-3">
          {type === "return" && <fieldset className="space-y-3" disabled={busy}>
            <legend className="fm-track-mono">{getCopy(design, "trackReqChooseItems")}</legend>
            {lines.map(line => <div key={line.index} className="flex flex-wrap items-center justify-between gap-3">
              <label className="flex min-h-[44px] items-center gap-2">
                <input type="checkbox" checked={selected[line.index] !== undefined} onChange={event => {
                  const next = { ...selected };
                  if (event.target.checked) next[line.index] = "1";
                  else delete next[line.index];
                  setSelected(next);
                }} />
                {[line.title, line.variantName].filter(Boolean).join(" · ")} × {line.quantity}
              </label>
              {selected[line.index] !== undefined && line.quantity > 1 && <label>
                {getCopy(design, "trackReqQuantity")}
                <input className="fm-track-input" inputMode="numeric" value={selected[line.index]}
                  onChange={e => setSelected({ ...selected, [line.index]: e.target.value })} />
              </label>}
            </div>)}
            {invalid && selectedRows.length > 0 && <p role="alert">{getCopy(design, "trackReqInvalidItems")}</p>}
            {deadline && <p>{getCopy(design, "trackReqReturnUntil").replace("{date}", returnTime(deadline))}</p>}
            <p>{getCopy(design, "trackReqReviewNote")}</p>
          </fieldset>}
          <label className="block space-y-2">
            <span className="fm-track-mono block">{getCopy(design, "trackReqMessageLabel")}</span>
            <textarea className="fm-track-input py-3" rows={3} maxLength={1000} value={message} onChange={(e) => setMessage(e.target.value)} />
          </label>
          <div className="flex flex-wrap gap-3">
            <button type="button" className="fm-track-btn" onClick={send} disabled={busy || invalid}>
              {busy && <Loader2 size={14} className="animate-spin" aria-hidden="true" />} {getCopy(design, type === "return" ? "trackReqSendReturn" : "trackReqSendCancel")}
            </button>
            <button type="button" className="fm-track-btn fm-track-btn-ghost" onClick={() => { setType(""); setError(""); }} disabled={busy}>{getCopy(design, "trackReqBack")}</button>
          </div>
        </div>
      )}
      {error && <p role="alert" className="text-sm fm-danger-text">{error}</p>}
    </section>
  );
}

/** "Your data": ask for a copy, or for deletion. The shop confirms by email before acting. */
export function PrivacyRequestBox({ design }: { design: any }) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"" | "busy" | "sent" | "error">("");
  const send = async (type: "export" | "delete") => {
    if (!email.trim() || state === "busy") return;
    setState("busy");
    try {
      const response = await functionFetch("createStripeCheckoutSession", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "privacyRequest", email: email.trim(), type }),
      });
      setState(response.ok ? "sent" : "error");
    } catch {
      setState("error");
    }
  };
  return (
    <section {...regionProps("trackingPrivacy")} className="max-w-xl mx-auto mt-12 fm-track-card p-6 sm:p-8 space-y-4">
      <p className="fm-track-mono">{getCopy(design, "trackPrivacyHeading")}</p>
      <p className="text-sm leading-6 fm-muted">{getCopy(design, "trackPrivacyText")}</p>
      {state === "sent" ? (
        <p role="status" className="text-sm leading-6">{getCopy(design, "trackPrivacySent")}</p>
      ) : (
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); send("export"); }}>
          <label className="block space-y-2">
            <span className="fm-track-mono block">{getCopy(design, "trackPrivacyEmail")}</span>
            <input type="email" required autoComplete="email" className="fm-track-input" value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <div className="flex flex-wrap gap-3">
            <button type="submit" className="fm-track-btn fm-track-btn-ghost" disabled={state === "busy"}>{getCopy(design, "trackPrivacyExport")}</button>
            <button type="button" className="fm-track-btn fm-track-btn-ghost" disabled={state === "busy"} onClick={(e) => { if ((e.currentTarget.form as HTMLFormElement)?.reportValidity()) send("delete"); }}>{getCopy(design, "trackPrivacyDelete")}</button>
          </div>
          {state === "error" && <p role="alert" className="text-sm fm-danger-text">{getCopy(design, "trackPrivacyError")}</p>}
        </form>
      )}
    </section>
  );
}
