import { type ReactNode, useState } from "react";
import { Link } from "react-router";
import { Download } from "lucide-react";
import { getTrackingUrl } from "../../../lib/tracking";
import type { DigitalEntry } from "../digitalLine";
import { orderLineNotes } from "../orderLineNotes";
import { orderChargedTotal, orderGiftCardRows, orderMoney } from "../orderMoney";
import { accountRequestLine, cancellationUpdate, requestTimeline, returnTime } from "../orderRequestRules";
import { orderStage, orderStep, statusCopyKey, trackLink } from "../orderStatus";
import { getCopy } from "../storeCopy";
import { regionProps } from "../storefrontRegions";
import { accountChoices, addressChangeProblem } from "../../../../shared/orderChanges";
import { AccountPhoto } from "./AccountPhoto";
import { OrderPanel, type OrderPanelKind } from "./OrderPanels";
import { hasReceipt, hasReturnLabel, PaperButton } from "./PaperButton";
import { type Copy, expectedDay, orderDayLine, orderPath, orderTitle, showsProgress, stepKey, stepKeys } from "./accountRules";

type Shared = { design: any; books: any[]; formatPrice: (n: number) => string };

const lineBook = (item: any, books: any[]) => books.find((b) => b.id === (item?.itemId ?? item?.id));

/** Paid, packing, on its way, delivered: how far this order is. */
export function OrderSteps({ order, copy }: { order: any; copy: Copy }) {
  if (!showsProgress(order)) return null;
  const at = orderStep(order);
  return (
    <ol className="fm-acct-steps">
      {stepKeys(order).map((key, n) => <li key={key} data-done={n <= at || undefined} aria-current={n === at ? "step" : undefined}>{copy(stepKey(key, n, at))}</li>)}
    </ol>
  );
}

function BuyAgain({ copy, name, onClick }: { copy: Copy; name: string; onClick: () => void }) {
  return <button type="button" {...regionProps("accountBuyAgain")} className="fm-acct-u" aria-label={`${copy("accountBuyAgain")}: ${name}`} onClick={onClick}>{copy("accountBuyAgain")}</button>;
}

/** The newest order, large: its photos, where it is and the two things people come for. */
export function LatestOrder({ order, design, books, onBuyAgain }: { order: any; design: any; books: any[]; onBuyAgain: (order: any) => void }) {
  const copy: Copy = (key, vars) => getCopy(design, key, vars);
  const items = (order.items || []).slice(0, 2);
  const expected = expectedDay(order);
  const moving = orderStage(order) === "active" && showsProgress(order);
  return (
    <section {...regionProps("accountOrders")} aria-labelledby="fm-acct-latest" className="fm-acct-sec fm-acct-now">
      {items.length > 0 && (
        <Link to={orderPath(order)} tabIndex={-1} aria-hidden="true" className="fm-acct-now-photos" data-one={items.length === 1 || undefined}>
          {items.map((item: any, n: number) => <AccountPhoto key={n} design={design} book={lineBook(item, books)} fallback={item.photoUrl} sizes={items.length === 1 ? "(max-width: 767px) 100vw, 560px" : "(max-width: 767px) 50vw, 320px"} />)}
        </Link>
      )}
      <div>
        <h2 id="fm-acct-latest" className="fm-acct-h2">{copy(statusCopyKey(order))}</h2>
        <p>{expected ? copy("accountExpected", { date: expected }) : orderDayLine(order, copy)}</p>
        <p className="fm-acct-soft">{orderTitle(order, copy)}</p>
        <OrderSteps order={order} copy={copy} />
        <div className="fm-acct-acts">
          {moving && <Link {...regionProps("accountTrackOrder")} to={trackLink(order)} className="fm-track-btn">{copy("accountTrackOrder")}</Link>}
          <Link to={orderPath(order)} className={moving ? "fm-track-btn fm-track-btn-ghost" : "fm-track-btn"}>{copy("accountSeeOrder")}</Link>
          {!moving && items.length > 0 && orderStage(order) !== "awaiting_payment" && <button type="button" {...regionProps("accountBuyAgain")} className="fm-track-btn fm-track-btn-ghost" onClick={() => onBuyAgain(order)}>{copy("accountBuyAgain")}</button>}
        </div>
      </div>
    </section>
  );
}

/** Earlier orders as photos. `first`: the account's first page, where a phone shows two of the three. */
export function OrderCards({ orders, design, books, formatPrice, first, onBuyAgain }: Shared & { orders: any[]; first?: boolean; onBuyAgain: (order: any) => void }) {
  const copy: Copy = (key, vars) => getCopy(design, key, vars);
  return (
    <ul className="fm-acct-cards" data-first={first || undefined}>
      {orders.map((order) => {
        const title = orderTitle(order, copy);
        const item = order.items?.[0];
        const done = orderStage(order) === "active" && orderStep(order) === 3;
        const when = orderDayLine(order, copy);
        return (
          <li key={order.id}>
            <Link to={orderPath(order)}>
              <AccountPhoto design={design} book={lineBook(item, books)} fallback={item?.photoUrl} sizes="(max-width: 767px) 50vw, 380px" />
              <span className="fm-acct-line">
                <span className="fm-acct-name">{title}</span>
                <span className="fm-acct-soft" translate="no">{orderChargedTotal(order, formatPrice)}</span>
              </span>
            </Link>
            <p className="fm-acct-soft">{done ? when : [copy(statusCopyKey(order)), when].filter(Boolean).join(". ")}</p>
            {(order.items?.length || 0) > 0 && orderStage(order) !== "awaiting_payment" && <BuyAgain copy={copy} name={title} onClick={() => onBuyAgain(order)} />}
          </li>
        );
      })}
    </ul>
  );
}

/** One order: what was bought, what it cost, where it went, and what can still be done about it. */
export function OrderView({ order, design, books, formatPrice, settings, downloads, onDownload, onBuyAgain, onUpdated }: Shared & {
  order: any; settings: any; onUpdated: (order: any) => void; downloads: DigitalEntry[]; onDownload: (order: any, itemId: string, variantId: string, file: number) => void; onBuyAgain: (order: any) => void;
}) {
  const copy: Copy = (key, vars) => getCopy(design, key, vars);
  const o = order;
  const money = (n: number | undefined) => orderMoney(n, o, formatPrice);
  const expected = expectedDay(o);
  const address = o.customer?.address;
  const delivered = orderStage(o) === "active" && orderStep(o) === 3;
  const moving = orderStage(o) === "active" && showsProgress(o);
  const row = (label: string, value: string, key?: string): ReactNode => <div key={key || label}><dt>{label}</dt><dd translate="no">{value}</dd></div>;
  const [panel, setPanel] = useState<OrderPanelKind | null>(null);
  const ask = accountRequestLine(o, settings?.returns, undefined, settings?.accountChoices);
  const canReturn = ask?.kind === "ask" && ask.return;
  const canMove = addressChangeProblem(o, { allowed: accountChoices(settings?.accountChoices).changeAddress }) === null;
  const digital = o.paymentStatus === "paid" ? downloads : [];
  return (
    <>
      <p className="fm-acct-soft" style={{ marginTop: 12 }}>
        {[delivered && orderDayLine(o, copy) ? "" : copy(statusCopyKey(o)), expected ? copy("accountExpected", { date: expected }) : orderDayLine(o, copy), o.paymentStatus === "partially_refunded" ? copy("accountPartiallyRefunded") : "", copy("accountOrderNumber", { order: o.orderId || o.id })].filter(Boolean).join(". ")}
      </p>
      <OrderSteps order={o} copy={copy} />
      <div className="fm-acct-order">
        <div>
          <h2 className="sr-only">{copy("accountItems")}</h2>
          <ul className="fm-acct-lines">
            {(o.items || []).map((item: any, n: number) => {
              const notes = orderLineNotes(item, copy, "account");
              return (
                <li key={n}>
                  <AccountPhoto design={design} book={lineBook(item, books)} fallback={item.photoUrl} sizes="92px" />
                  <div>
                    <strong>{item.title}</strong>
                    <p className="fm-acct-soft">{[item.variantName, copy("accountQuantity", { qty: item.quantity || 1 })].filter(Boolean).join(", ")}</p>
                    {notes.length > 0 && <ul {...regionProps("accountLineDetails")} className="fm-acct-soft">{notes.map((note, i) => <li key={i}>{note}</li>)}</ul>}
                    {orderStage(o) !== "awaiting_payment" && <BuyAgain copy={copy} name={item.title} onClick={() => onBuyAgain({ ...o, items: [item] })} />}
                  </div>
                  <span translate="no">{money((Number(item.price) || 0) * (Number(item.quantity) || 1))}</span>
                </li>
              );
            })}
          </ul>
          <div className="fm-acct-under">
            <div className="fm-acct-acts">
              {moving && <Link {...regionProps("accountTrackOrder")} to={trackLink(o)} className="fm-track-btn">{copy("accountTrackOrder")}</Link>}
              {canReturn && <button type="button" {...regionProps("accountRequests")} className={moving ? "fm-track-btn fm-track-btn-ghost" : "fm-track-btn"} onClick={() => setPanel("return")}>{copy("trackReqReturn")}</button>}
              {hasReceipt(o) && <PaperButton design={design} order={o} paper="orderReceipt" />}
              {!moving && !delivered && <Link {...regionProps("accountTrackOrder")} to={trackLink(o)} className="fm-track-btn fm-track-btn-ghost">{copy("accountOrderPage")}</Link>}
            </div>
            <OrderAsks order={o} design={design} copy={copy} returns={settings?.returns} choices={settings?.accountChoices} onCancel={() => setPanel("cancel")}
              onBuyAgain={orderStage(o) !== "awaiting_payment" && (o.items?.length || 0) > 1 ? () => onBuyAgain(o) : undefined} />
          </div>
          {digital.length > 0 && (
            <section {...regionProps("accountDownloads")} className="fm-acct-sec fm-acct-part">
              <h2 className="fm-acct-h2">{copy("accountDigitalTitle")}</h2>
              <p className="fm-acct-soft">{copy("accountDigitalText")}</p>
              <ul className="fm-acct-lines">
                {digital.map((item) => (
                  <li key={`${item.itemId}|${item.variantId}|${item.file}`} className="fm-acct-plain">
                    <strong>{item.title}</strong>
                    <button type="button" className="fm-track-btn fm-track-btn-ghost" aria-label={`${copy("accountDownload")}: ${item.title}`} onClick={() => onDownload(o, item.itemId, item.variantId, item.file)}>
                      <Download size={16} aria-hidden="true" /> {copy("accountDownload")}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
        <div>
          <dl className="fm-acct-sum">
            {row(copy("summarySubtotal"), money(o.subtotal))}
            {row(copy("accountLogisticsFee"), money(o.shipping))}
            {o.discount > 0 && row(copy("summaryDiscount"), `-${money(o.discount)}`)}
            {o.tax > 0 && row(copy("summaryTax"), money(o.tax))}
            {o.tip > 0 && row(copy("coTipRow"), money(o.tip))}
            {orderGiftCardRows(o).map((card, n) => row(getCopy(design, "coGiftCardSummary", { last4: card.last4 }), `-${money(card.cad)}`, `gc-${n}`))}
            {o.poNumber && row(copy("accountTradeOrderNumber"), o.poNumber)}
            <div className="fm-acct-total"><dt>{copy("summaryTotal")}</dt><dd translate="no">{orderChargedTotal(o, formatPrice)}</dd></div>
          </dl>
          {address?.street && (
            <div className="fm-acct-side">
              <h2>{copy("accountShipTo")}</h2>
              <p className="fm-acct-soft" translate="no">{o.customer?.name}<br />{[address.street, address.unit].filter(Boolean).join(", ")}<br />{[address.city, [address.state, address.zip].filter(Boolean).join(" ")].filter(Boolean).join(", ")}<br />{address.country}</p>
              {canMove && <button type="button" {...regionProps("accountChangeAddress")} className="fm-acct-u" onClick={() => setPanel("address")}>{copy("accountFixAddress")}</button>}
            </div>
          )}
          {o.trackingNumber && (
            <div {...regionProps("accountShipment")} className="fm-acct-side">
              <h2>{copy("accountDispatch")}</h2>
              <p className="fm-acct-soft" translate="no">{[o.trackingCarrier, o.trackingNumber].filter(Boolean).join(" ")}</p>
              <a href={getTrackingUrl(o.trackingCarrier, o.trackingNumber, o.trackingUrl)} target="_blank" rel="noopener noreferrer" className="fm-acct-u">{copy("accountTrackPackage")}</a>
            </div>
          )}
        </div>
      </div>
      {panel && <OrderPanel kind={panel} design={design} order={o} books={books} returns={settings?.returns} formatPrice={formatPrice} onUpdated={onUpdated} onClose={() => setPanel(null)} />}
    </>
  );
}

/** Under the buttons: how a return is going, that a request arrived, or the smaller things still possible. */
function OrderAsks({ order, design, copy, returns, choices, onCancel, onBuyAgain }: { order: any; design: any; copy: Copy; returns: any; choices: any; onCancel: () => void; onBuyAgain?: () => void }) {
  const line = accountRequestLine(order, returns, undefined, choices);
  const reviewed = cancellationUpdate(order);
  const cancel = line?.kind === "ask" && line.cancel;
  const parts = order.partShipments?.length > 0;
  const progress = order.returnProgress;
  return (
    <>
      {line && line.kind !== "ask" && (
        <section {...regionProps("accountRequests")} className="fm-acct-return" tabIndex={-1} data-asked="">
          {progress && <h2 className="fm-acct-h2">{copy("trackReturnHeading")}</h2>}
          <p role="status">{copy(line.key)}</p>
          {progress?.instructions && <p style={{ whiteSpace: "pre-wrap" }}>{progress.instructions}</p>}
          {hasReturnLabel(order) && <PaperButton design={design} order={order} paper="returnLabel" className="fm-track-btn" />}
          <ul className="fm-acct-soft">{requestTimeline(order).map((event) => <li key={event.key}>{copy(event.key)}, {returnTime(event.time, true)}</li>)}</ul>
        </section>
      )}
      {line?.kind === "ask" && reviewed && <p>{copy(reviewed)}</p>}
      {line?.kind === "ask" && line.deadline && <p className="fm-acct-soft">{copy("trackReqReturnUntil", { date: returnTime(line.deadline, true) })}</p>}
      {(cancel || parts || onBuyAgain) && <div className="fm-acct-acts" style={{ columnGap: 28, rowGap: 0 }}>
        {onBuyAgain && <button type="button" {...regionProps("accountBuyAgain")} className="fm-acct-u" onClick={onBuyAgain}>{copy("accountBuyAgainAll")}</button>}
        {cancel && <button type="button" {...regionProps("accountRequests")} className="fm-acct-u" onClick={onCancel}>{copy("trackReqCancel")}</button>}
        {parts && <Link to={trackLink(order)} className="fm-acct-u">{copy("trackPartsTitle")} ({order.partShipments.length})</Link>}
      </div>}
    </>
  );
}
