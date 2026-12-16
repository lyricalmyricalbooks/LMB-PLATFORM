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
  const control = "block mt-1 w-full min-h-[44px] rounded-xl border border-current bg-transparent px-3 text-base";
  return <>
    <div className="flex flex-wrap items-end gap-4 mb-4">
      <label className="flex-1 min-w-0 basis-56 text-sm">{copy("accountHistorySearch")}
        <input type="search" autoComplete="off" data-clarity-mask="true" className={control} value={search} onChange={e => setSearch(e.target.value)} />
      </label>
      <label className="max-w-full text-sm">{copy("accountHistoryStatus")}
        <select className={control} value={status} onChange={e => setStatus(e.target.value)}>
          <option value="">{copy("accountHistoryAll")}</option>
          {statuses.map(key => <option key={key} value={key}>{copy(key)}</option>)}
        </select>
      </label>
      {(search || status) && <button type="button" className="min-h-[44px] underline text-sm" onClick={() => { setSearch(""); setStatus(""); }}>{copy("accountHistoryClear")}</button>}
    </div>
    <p role="status" className="text-sm mb-4">{!matches.length ? copy("accountHistoryNone") :
      getCopy(design, "accountHistoryCount", { count: matches.length, total: orders.length })}</p>
    {children(matches)}
  </>;
}
