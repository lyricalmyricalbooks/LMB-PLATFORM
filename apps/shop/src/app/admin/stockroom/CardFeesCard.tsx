// Tax centre › Card fees for the year (cardFees.ts). Reads the website orders the page already loaded. The fees count as
// a cost by themselves, so this card only shows them.
import { fmt } from "@stockroom/money.js";

import { DataTable, SectionCard } from "../riso/components";
import { cardFeesForYear } from "./cardFees";

export function CardFeesCard({ orders, year }: { orders: Record<string, any>[]; year: string }) {
  const { lines, missing } = cardFeesForYear(orders, year);
  if (!lines.length && !missing) return null;
  return (
    <SectionCard title={`Card fees, ${year}`} description="Already counted in your profit. Nothing to log." flush>
      <DataTable caption="Card fees" rows={lines} rowKey={(l) => l.currency} columns={[
        { key: "cur", header: "Currency", render: (l) => l.currency },
        { key: "orders", header: "Orders", render: (l) => l.orders },
        { key: "fee", header: "Fees", phone: "end", render: (l) => fmt(l.feeMinor / 100, l.currency) },
      ]} />
      {missing > 0 && <p className="rp-hint">{missing} paid order{missing === 1 ? "'s fee isn't" : "s' fees aren't"} known yet. They fill in once the payout arrives.</p>}
    </SectionCard>
  );
}
