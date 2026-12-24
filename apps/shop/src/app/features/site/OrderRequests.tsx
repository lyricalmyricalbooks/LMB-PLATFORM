import { useState } from "react";
import { functionFetch } from "../../lib/functionsBase";
import { returnDeadline, returnSettings } from "../../../shared/returnRequests";
import { hasReturnLabel, PaperButton } from "./account/PaperButton";
import { OrderPanel, type OrderPanelKind } from "./account/OrderPanels";
import { cancellationUpdate, progressKey, requestOptions, requestTimeline, REQUESTS_ANCHOR, returnTime } from "./orderRequestRules";
import { getCopy } from "./storeCopy";
import { regionProps } from "./storefrontRegions";

/**
 * "Ask to cancel" on the order-tracking page (until the order ships), and "Return something" after it when the shop takes
 * returns. The forms open in a side panel (account/OrderPanels.tsx), the same ones the account's order page uses.
 */
export function OrderRequestBox({ design, order, access, onUpdated, returns = null, choices = null, books = [], formatPrice }: {
  design: any; order: any; access: { email?: string; key?: string }; onUpdated: (order: any) => void; returns?: any; /** What the shop lets customers do (Settings › Customer accounts). */ choices?: any; books?: any[]; formatPrice: (n: number) => string;
}) {
  const [panel, setPanel] = useState<OrderPanelKind | null>(null);
  const options = requestOptions(order, returns, undefined, choices);
  const deadline = options.return ? returnDeadline(order, returnSettings(returns)) : null;
  const open = order?.customerRequest?.status === "open";
  const progress = order?.returnProgress;
  const update = cancellationUpdate(order);
  const events = requestTimeline(order);
  const history = events.length > 0 && <ol className="list-none p-0 space-y-2 text-sm fm-muted">
    {events.map(event => <li key={event.key}>{getCopy(design, event.key)} · <time dateTime={event.time}>{returnTime(event.time)}</time></li>)}
  </ol>;
  if (progress) return <section id={REQUESTS_ANCHOR} {...regionProps("trackingRequests")} tabIndex={-1} data-asked="" className="fm-track-card p-6 sm:p-8 space-y-4">
    <p className="fm-track-mono">{getCopy(design, "trackReturnHeading")}</p>
    <p role="status">{getCopy(design, progressKey(order))}</p>
    {progress.exchanged && progress.replacements?.length > 0 && <ul className="space-y-2">
      {progress.replacements.map((line: { index: number; quantity: number; name: string }) =>
        <li key={line.index}>{line.quantity} × {[order.items?.[line.index]?.title, line.name].filter(Boolean).join(" · ")}</li>)}
    </ul>}
    {progress.instructions && <p className="whitespace-pre-wrap text-sm leading-6">{progress.instructions}</p>}
    {hasReturnLabel(order) && <PaperButton design={design} order={order} accessKey={access.key} paper="returnLabel" className="fm-track-btn" />}
    {history}
  </section>;
  if (!open && !update && !options.cancel && !options.return) return null;

  return (
    <section id={REQUESTS_ANCHOR} {...regionProps("trackingRequests")} tabIndex={-1} data-asked="" className="fm-track-card p-6 sm:p-8 space-y-4">
      <p className="fm-track-mono">{getCopy(design, "trackReqHeading")}</p>
      {update && <p role="status">{getCopy(design, update)}</p>}
      {history}
      {open ? (
        <div><p role="status" className="text-sm leading-6">{getCopy(design, order.customerRequest.type === "cancel" ? "trackReqOpenCancel" : "trackReqOpenReturn")}</p>
          {order.customerRequest.items?.map((row: {index:number; quantity:number}) => <p key={row.index}>{row.quantity} × {[order.items[row.index]?.title, order.items[row.index]?.variantName].filter(Boolean).join(" · ")}</p>)}
        </div>
      ) : !options.cancel && !options.return ? null : (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-3">
            {options.return && <button type="button" className="fm-track-btn" onClick={() => setPanel("return")}>{getCopy(design, "trackReqReturn")}</button>}
            {options.cancel && <button type="button" className="fm-track-btn fm-track-btn-ghost" onClick={() => setPanel("cancel")}>{getCopy(design, "trackReqCancel")}</button>}
          </div>
          {deadline && <p className="text-sm leading-6 fm-muted">{getCopy(design, "trackReqReturnUntil", { date: returnTime(deadline, true) })}</p>}
        </div>
      )}
      {panel && <OrderPanel kind={panel} design={design} order={order} books={books} accessKey={access.key} returns={returns} formatPrice={formatPrice}
        onUpdated={onUpdated} onClose={() => setPanel(null)} />}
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
