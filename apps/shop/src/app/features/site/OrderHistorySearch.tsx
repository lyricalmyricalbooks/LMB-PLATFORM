import { useState, type ReactNode } from "react";
import { statusCopyKey } from "./orderStatus";
import { getCopy } from "./storeCopy";

const fold = (value: unknown) => String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function OrderHistorySearch({ orders, design, children }: {
  orders: any[];
  design: any;
  children: (matches: any[]) => ReactNode;
}) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const statuses = Array.from(new Set(orders.map(statusCopyKey)));
  const terms = fold(search).trim().replace(/^#/, "").split(/\s+/).filter(Boolean);
  const matches = orders.filter(order => {
    if (status && statusCopyKey(order) !== status) return false;
    if (!terms.length) return true;
    const fields = [order.orderId || order.id, ...(order.items || []).map((item: any) => item.title)].map(fold);
    return terms.every(term => fields.some(field => field.includes(term)));
  });
  const copy = (key: string) => getCopy(design, key);
  const filtering = !!(search || status);
  return <>
    <div className="fm-acct-find" hidden={!filtering && orders.length < 6}>
      <label>{copy("accountHistorySearch")}
        <input type="search" autoComplete="off" data-clarity-mask="true" className="fm-track-input" value={search} onChange={e => setSearch(e.target.value)} />
      </label>
      <label>{copy("accountHistoryStatus")}
        <select className="fm-track-input" value={status} onChange={e => setStatus(e.target.value)}>
          <option value="">{copy("accountHistoryAll")}</option>
          {statuses.map(key => <option key={key} value={key}>{copy(key)}</option>)}
        </select>
      </label>
      {filtering && <button type="button" className="fm-acct-u" onClick={() => { setSearch(""); setStatus(""); }}>{copy("accountHistoryClear")}</button>}
    </div>
    <p role="status" className={filtering ? "fm-acct-soft mb-4" : "sr-only"}>{!filtering ? "" : !matches.length ? copy("accountHistoryNone") :
      getCopy(design, "accountHistoryCount", { count: matches.length, total: orders.length })}</p>
    {children(matches)}
  </>;
}
