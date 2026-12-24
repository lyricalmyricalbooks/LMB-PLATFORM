// Sorting out one order in a side panel (better customer accounts, stage 3): ask to return, ask to cancel, or change the
// delivery address. Used by the account's order page and the order-tracking page. The shop still decides every return and
// cancellation; nothing here refunds, cancels or restocks.
import { type FormEvent, type ReactNode, useState } from "react";
import { returnLines } from "../../../../shared/returnReview";
import { returnDeadline, returnSettings } from "../../../../shared/returnRequests";
import { postalRequired } from "../../../../shared/addressRules";
import { RETURN_REASONS, RETURN_WANTS, type ReturnReason, type ReturnWant } from "../../../../shared/orderChanges";
import { orderMoney } from "../orderMoney";
import { returnTime } from "../orderRequestRules";
import { getCopy } from "../storeCopy";
import { AccountPhoto } from "./AccountPhoto";
import type { Copy } from "./accountRules";
import { sendOrderAsk, type OrderAsk } from "./orderAsk";
import { SidePanel } from "./SidePanel";
import { ORDER_PANEL_CSS } from "./sidePanelStyle";

export type OrderPanelKind = "return" | "cancel" | "address";
type Props = { design: any; order: any; books: any[]; accessKey?: string; returns?: any; formatPrice: (n: number) => string; onUpdated: (order: any) => void; onClose: () => void };

/** The server's refusal in the shop's words. */
const refusal = (error: string, copy: Copy): string =>
  error === "invalid_items" ? copy("trackReqInvalidItems") : error === "already_shipped" ? copy("trackReqErrShipped") : error === "window_closed" ? copy("trackReqErrWindow")
    : error === "too_many" ? copy("trackErrTooMany") : copy("trackReqError");
const addressRefusal = (error: string, copy: Copy): string =>
  ["already_packed", "already_shipped"].includes(error) ? copy("accountFixErrPacked") : error === "other_region" ? copy("accountFixErrRegion") : copy("accountFixErrSave");

export function OrderPanel({ kind, ...props }: Props & { kind: OrderPanelKind }) {
  const Form = kind === "return" ? ReturnForm : kind === "cancel" ? CancelForm : AddressChange;
  return (
    <SidePanel design={props.design} titleId="fm-ask-title" css={ORDER_PANEL_CSS} onClose={props.onClose}
      target={`copy:${kind === "address" ? "Customer account" : "Order tracking"}|style:accounts`} studioName="Order panel">
      <Form {...props} />
    </SidePanel>
  );
}

function Top({ design, title, onClose }: { design: any; title: string; onClose: () => void }) {
  return <div className="fm-side-top">
    <h2 id="fm-ask-title" tabIndex={-1} data-autofocus="">{title}</h2>
    <button type="button" onClick={onClose} className="fm-acct-u">{getCopy(design, "accountSignInClose")}</button>
  </div>;
}

/** Sends one ask, then closes with the order as the server saved it. */
function useAsk({ order, accessKey, onUpdated, onClose }: Props, words: (error: string) => string) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const send = async (ask: OrderAsk) => {
    if (busy) return;
    setBusy(true);
    setError("");
    const answer = await sendOrderAsk(order, accessKey, ask);
    setBusy(false);
    if ("error" in answer) { setError(words(answer.error)); return; }
    onUpdated({ ...order, ...answer.order });
    onClose();
    // The button that opened this may be gone now: keyboard and screen-reader users carry on at what replaced it.
    setTimeout(() => { if (document.activeElement === document.body) document.querySelector<HTMLElement>("[data-asked]")?.focus(); }, 60);
  };
  return { busy, error, setError, send };
}

function Send({ busy, error, note, after, children }: { busy: boolean; error: string; note?: ReactNode; after?: ReactNode; children: ReactNode }) {
  return <>{note}<div className="fm-ask-send">
    {error && <p role="alert" className="fm-ask-bad">{error}</p>}
    <button type="submit" className="fm-track-btn" disabled={busy} aria-busy={busy}>{children}</button>
    {after}
  </div></>;
}

function ReturnForm(props: Props) {
  const { design, order, books, returns, formatPrice, onClose } = props;
  const copy: Copy = (key, vars) => getCopy(design, key, vars);
  const lines = returnLines(order);
  // One product bought once: there is nothing to choose, so it starts ticked.
  const [picked, setPicked] = useState<Record<number, number>>(() => lines.length === 1 ? { [lines[0].index]: 1 } : {});
  const [reason, setReason] = useState<ReturnReason | "">("");
  const [wants, setWants] = useState<ReturnWant>("refund");
  const [message, setMessage] = useState("");
  const { busy, error, setError, send } = useAsk(props, (e) => refusal(e, copy));
  const rows = Object.entries(picked).map(([index, quantity]) => ({ index: Number(index), quantity }));
  // Only a price without a discount or gift card is what would come back; otherwise the button names no amount.
  const plain = !(order.discount > 0) && !(order.giftCardAmount > 0) && !order.giftCardRedemptions?.length;
  const value = rows.reduce((sum, row) => sum + (Number(order.items[row.index]?.price) || 0) * row.quantity, 0);
  const sized = lines.some((line) => line.variantName);
  const deadline = returnDeadline(order, returnSettings(returns));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!rows.length) { setError(copy("trackReqPickOne")); return; }
    void send({ action: "orderRequest", type: "return", message, returnItems: rows, reason, wants });
  };
  return <>
    <Top design={design} title={copy("trackReqReturn")} onClose={onClose} />
    <form className="fm-ask" onSubmit={submit}>
      <fieldset disabled={busy}>
        <legend className="sr-only">{copy("trackReqChooseItems")}</legend>
        <ul className="fm-ask-lines">
          {lines.map((line) => {
            const item = order.items[line.index];
            const on = picked[line.index] !== undefined;
            const price = orderMoney(Number(item.price) || 0, order, formatPrice);
            return <li key={line.index}>
              <label>
                <input type="checkbox" checked={on} onChange={(e) => {
                  const { [line.index]: _gone, ...rest } = picked;
                  setPicked(e.target.checked ? { ...rest, [line.index]: 1 } : rest);
                  setError("");
                }} />
                <AccountPhoto design={design} book={books.find((b) => b.id === (item.itemId ?? item.id))} fallback={item.photoUrl} sizes="72px" />
                <span>
                  <strong>{item.title}</strong>
                  <span className="fm-acct-soft">{[item.variantName, line.quantity > 1 ? copy("trackReqEach", { price }) : price].filter(Boolean).join(", ")}</span>
                </span>
              </label>
              {on && line.quantity > 1 && <span className="fm-ask-select"><select className="fm-track-input" aria-label={`${copy("trackReqQuantity")}: ${item.title}`} value={picked[line.index]}
                onChange={(e) => setPicked({ ...picked, [line.index]: Number(e.target.value) })}>
                {Array.from({ length: line.quantity }, (_, n) => <option key={n} value={n + 1}>{copy("trackReqOf", { count: n + 1, total: line.quantity })}</option>)}
              </select></span>}
            </li>;
          })}
        </ul>
      </fieldset>
      <div>
        <label className="fm-ask-label" htmlFor="fm-ask-why" style={{ display: "block" }}>{copy("trackReqWhy")}</label>
        <span className="fm-ask-select"><select id="fm-ask-why" className="fm-track-input" required value={reason} disabled={busy} onChange={(e) => setReason(e.target.value as ReturnReason)}>
          <option value="" disabled>{copy("trackReqWhyPick")}</option>
          {RETURN_REASONS.filter((r) => r !== "wrong_size" || sized).map((r) => <option key={r} value={r}>{copy(`trackReqWhy_${r}`)}</option>)}
        </select></span>
      </div>
      <fieldset disabled={busy}>
        <legend>{copy("trackReqWant")}</legend>
        {RETURN_WANTS.map((want) => <label key={want} className="fm-ask-pick">
          <input type="radio" name="fm-ask-want" checked={wants === want} onChange={() => setWants(want)} />{copy(`trackReqWant_${want}`)}
        </label>)}
      </fieldset>
      <label>
        <span className="fm-ask-label" style={{ margin: 0 }}>{reason === "other" ? copy("trackReqTellUs") : copy("trackReqMessageLabel")}</span>
        <textarea className="fm-track-input" rows={3} maxLength={1000} required={reason === "other"} value={message} disabled={busy} onChange={(e) => setMessage(e.target.value)} />
      </label>
      <Send busy={busy} error={error} note={<p className="fm-acct-soft">{copy("trackReqReviewNote")}{deadline ? ` ${copy("trackReqReturnUntil", { date: returnTime(deadline, true) })}` : ""}</p>}>
        {plain && value > 0 ? copy("trackReqSendReturnFor", { price: orderMoney(value, order, formatPrice) }) : copy("trackReqSendReturn")}
      </Send>
    </form>
  </>;
}

function CancelForm(props: Props) {
  const copy: Copy = (key, vars) => getCopy(props.design, key, vars);
  const [message, setMessage] = useState("");
  const { busy, error, send } = useAsk(props, (e) => refusal(e, copy));
  return <>
    <Top design={props.design} title={copy("trackReqCancel")} onClose={props.onClose} />
    <form className="fm-ask" onSubmit={(e) => { e.preventDefault(); void send({ action: "orderRequest", type: "cancel", message }); }}>
      <p className="fm-acct-soft">{copy("trackReqCancelNote")}</p>
      <label>
        <span>{copy("trackReqMessageLabel")}</span>
        <textarea className="fm-track-input" rows={3} maxLength={1000} value={message} disabled={busy} onChange={(e) => setMessage(e.target.value)} />
      </label>
      <Send busy={busy} error={error} after={<button type="button" className="fm-track-btn fm-track-btn-ghost" disabled={busy} onClick={props.onClose}>{copy("trackReqBack")}</button>}>
        {copy("trackReqSendCancel")}
      </Send>
    </form>
  </>;
}

function AddressChange(props: Props) {
  const { design, order, onClose } = props;
  const copy: Copy = (key, vars) => getCopy(design, key, vars);
  const now = order.customer?.address || {};
  const [value, setValue] = useState(() => ({ street: "", unit: "", city: "", zip: "", ...now }) as Record<string, string>);
  const { busy, error, send } = useAsk(props, (e) => addressRefusal(e, copy));
  // The shop's own delivery round is priced by postal code, so that stays too.
  const local = (order.fulfillmentSelection?.method || order.fulfillment?.method) === "local_delivery";
  const field = (key: string, label: string, fill: string, extra: { required?: boolean; readOnly?: boolean } = {}) => <label>
    {label}
    <input className="fm-track-input" autoComplete={fill} value={value[key] || ""} maxLength={200} disabled={busy} {...extra} onChange={(e) => setValue({ ...value, [key]: e.target.value })} />
  </label>;
  return <>
    <Top design={design} title={copy("accountFixAddress")} onClose={onClose} />
    <form className="fm-ask" data-clarity-mask="true" onSubmit={(e) => { e.preventDefault(); void send({ action: "orderAddress", address: { ...value, state: now.state || "", country: now.country || "" } }); }}>
      <p className="fm-acct-soft">{copy("accountFixAddressNote", { place: [local && now.zip, now.state, now.country].filter(Boolean).join(", ") })}</p>
      <div className="fm-ask-two">
        {field("street", copy("accountFieldStreet"), "address-line1", { required: true })}
        {field("unit", copy("accountFixUnit"), "address-line2")}
        {field("city", copy("accountFieldCity"), "address-level2", { required: true })}
        {!local && field("zip", copy("accountFieldZip"), "postal-code", { required: postalRequired(now.country) })}
      </div>
      <Send busy={busy} error={error}>{copy("accountFixAddressSave")}</Send>
    </form>
  </>;
}
