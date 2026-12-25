// One person's emails (Settings › Email sender › Deliveries): what is wrong and what to do about it, every recent email to
// them, and what they bought.
import { useEffect, useState } from "react";
import type { QueuedEmail } from "./EmailDeliveries";
import { deliveryAdvice, deliveryDetail, deliveryKind, deliveryTime, emailsTo, KIND_LABEL, type DeliveryRow } from "./emailSenderView";
import { OrderRows } from "./OrderRows";
import { getOrdersCached } from "./ordersCache";
import { Drawer, PrimaryButton, SecondaryButton } from "./riso/components";
import { Heads } from "./riso/popup";
import { Facts, StoryPart } from "./riso/story";

export function EmailPerson({ address, rows, queued, busy, onRetry, onRecord, onClose }: {
  address: string; rows: DeliveryRow[]; queued: Map<string, QueuedEmail>; busy: string; onRetry: (entry: QueuedEmail) => void; onRecord: () => void; onClose: () => void;
}) {
  const [orders, setOrders] = useState<any[]>([]);
  useEffect(() => {
    let live = true;
    const who = address.trim().toLowerCase();
    void getOrdersCached().then((all) => { if (live) setOrders((all || []).filter((o) => o.isTest !== true && String(o.customer?.email || "").trim().toLowerCase() === who)); }, () => { /* the emails still show */ });
    return () => { live = false; };
  }, [address]);
  const mine = emailsTo(rows, address);
  const wrong = mine.find((r) => deliveryAdvice(r));
  const arrived = mine.filter((r) => deliveryKind(r) === "sent").length;
  const entry = wrong?.outboxId ? queued.get(wrong.outboxId) : undefined;
  const name = orders.find((o) => o.customer?.name)?.customer.name;
  return (
    <Drawer open onClose={onClose} title={name || address} description={name ? address : "Their emails and orders"} footer={<PrimaryButton onClick={onRecord}>Open customer</PrimaryButton>}>
      <div className="rp-story">
        {wrong && <Heads title={deliveryDetail(wrong)} action={entry && <SecondaryButton size="sm" disabled={!!busy} onClick={() => onRetry(entry)}>{busy === entry.id ? "Sending…" : "Retry"}</SecondaryButton>}>{deliveryAdvice(wrong)}</Heads>}
        <Facts facts={[
          { label: "Got through", value: `${arrived} of ${mine.length}`, note: "recent emails" },
          { label: "Newest email", value: deliveryTime(mine[0]?.at) },
        ]} />
        <StoryPart title="Emails to them">
          <ul className="rp-storylines">
            {mine.slice(0, 12).map((r) => { const kind = deliveryKind(r); return <li key={r.id}><span className="rp-storyline-main"><strong>{r.subject || "Email"}</strong><small>{deliveryTime(r.at)}{kind === "sent" ? "" : `, ${deliveryDetail(r).toLowerCase()}`}</small></span><span className="es-status" data-kind={kind}>{KIND_LABEL[kind]}</span></li>; })}
          </ul>
        </StoryPart>
        {orders.length > 0 && <StoryPart title={orders.length === 1 ? "Their order" : `Their ${orders.length} orders`}><OrderRows orders={orders} /></StoryPart>}
      </div>
    </Drawer>
  );
}
