import { Link } from "react-router";
import { orderChargedTotal } from "../orderMoney";
import { getCopy } from "../storeCopy";
import { regionProps } from "../storefrontRegions";
import { dueLine, orderPath, type Copy } from "./accountRules";
import type { AccountHome } from "./accountHome";

/** An approved trade account: how they pay, and the invoices still open. The shop marks an invoice paid; nothing is paid here. */
export function TradeAccount({ design, trade, formatPrice }: { design: any; trade: NonNullable<AccountHome["trade"]>; formatPrice: (n: number) => string }) {
  const copy: Copy = (key, vars) => getCopy(design, key, vars);
  return (
    <>
      <section {...regionProps("accountTrade")} className="fm-acct-sec">
        {trade.name && <p><strong>{trade.name}</strong></p>}
        <p className="fm-acct-soft">{copy("accountTradePrices")} {trade.terms > 0 ? copy("accountTradeTerms", { days: trade.terms }) : copy("accountTradeCard")}</p>
      </section>
      {(trade.terms > 0 || trade.invoices.length > 0) && (
        <section aria-labelledby="fm-acct-unpaid" className="fm-acct-sec fm-acct-part">
          <h2 id="fm-acct-unpaid" className="fm-acct-h2">{copy("accountTradeUnpaid")}</h2>
          {trade.invoices.length ? <ul className="fm-acct-lines">
            {trade.invoices.map((bill) => {
              const late = Boolean(bill.dueAt) && Date.parse(bill.dueAt) < Date.now();
              return <li key={bill.id} className="fm-acct-plain">
                <div>
                  <Link to={orderPath(bill)} className="fm-acct-u">{copy("accountOrderNumber", { order: bill.orderId })}</Link>
                  {bill.dueAt && <p className={late ? undefined : "fm-acct-soft"}>{dueLine(bill.dueAt, copy)}</p>}
                </div>
                <span translate="no">{orderChargedTotal(bill, formatPrice)}</span>
              </li>;
            })}
          </ul> : <p className="fm-acct-soft">{copy("accountTradeNone")}</p>}
        </section>
      )}
    </>
  );
}
