// "How it's doing" on a saved product's page (products round two, step 15): the last 90 days of views, adds to the bag,
// sold and money in, and which sizes and colours sell. Rules in productReport.ts; real paid orders only.
import { useEffect, useMemo, useState } from "react";
import { DataTable, ErrorState, LoadingState, MetricCard, SectionCard } from "./riso/components";
import { adminApi } from "./api";
import { MONEY_SIGN } from "./moneySign";
import { productReport, REPORT_DAYS, type SizeRow } from "./productReport";

const money = (n: number) => `${MONEY_SIGN}${n.toFixed(2)}`;
const MINUTE = 60_000;

// One read of the orders and daily visit counts for the session, shared by every product opened within five minutes.
let cached: { at: number; data: Promise<{ orders: any[]; traffic: any[] | null }> } | null = null;
export function reportData(now = Date.now()) {
  if (!cached || now - cached.at > 5 * MINUTE) {
    const from = new Date(now - REPORT_DAYS * 86_400_000).toISOString().slice(0, 10);
    const to = new Date(now).toISOString().slice(0, 10);
    const data = Promise.all([
      adminApi.getAllOrders(),
      adminApi.getDailyAnalyticsBetween(from, to).catch(() => null),
    ]).then(([orders, traffic]) => ({ orders, traffic }));
    data.catch(() => { cached = null; });
    cached = { at: now, data };
  }
  return cached.data;
}

export function ProductReportCard({ book }: { book: any }) {
  const [data, setData] = useState<{ orders: any[]; traffic: any[] | null } | null>(null);
  const [failed, setFailed] = useState(false);
  const [tries, setTries] = useState(0);
  useEffect(() => {
    let live = true;
    setFailed(false);
    reportData().then((d) => { if (live) setData(d); }).catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [tries]);
  const report = useMemo(() => (data ? productReport(book, data.orders, data.traffic) : null), [data, book]);

  const description = `Last ${REPORT_DAYS} days. Real paid orders only, never tests or practice orders.`;
  if (failed) return <SectionCard title="How it's doing" description={description}><ErrorState title="The report didn't load" description="Check your connection and try again." onRetry={() => setTries((n) => n + 1)} /></SectionCard>;
  if (!report) return <SectionCard title="How it's doing" description={description}><LoadingState label="Adding up its sales…" /></SectionCard>;
  const visits = (n: number | null) => (n === null ? "–" : n.toLocaleString());
  const lastSale = report.lastSaleDays === null ? "Not sold yet" : report.lastSaleDays === 0 ? "Last sale today" : `Last sale ${report.lastSaleDays} ${report.lastSaleDays === 1 ? "day" : "days"} ago`;
  const turned = report.views && report.views > 0 ? Math.round((report.sold / report.views) * 1000) / 10 : null;
  return (
    <SectionCard title="How it's doing" description={description}>
      <div className="rp-kpi-grid be-report-figures">
        <MetricCard label="Views" value={visits(report.views)} footer={report.views === null ? "No visit counts yet" : "Times its page opened"} />
        <MetricCard label="Added to bag" value={visits(report.adds)} footer={report.views ? `${Math.round(((report.adds || 0) / report.views) * 100)}% of views` : "Taps on Add to bag"} />
        <MetricCard label="Sold" value={report.sold.toLocaleString()} footer={report.orders ? `In ${report.orders} ${report.orders === 1 ? "order" : "orders"}${turned !== null ? ` · ${turned}% of views` : ""}` : lastSale} />
        <MetricCard label="Money in" value={money(report.money)} footer={report.orders ? lastSale : "Before tax and shipping"} />
      </div>
      {report.sizes.length > 0 ? (
        <DataTable caption="Which sizes and colours sell" rowKey={(r: SizeRow) => r.variantId} rows={report.sizes} stackOnPhone
          columns={[
            { key: "name", header: "Choice", lead: true, render: (r: SizeRow) => r.name || "Unnamed" },
            { key: "sold", header: "Sold", numeric: true, render: (r: SizeRow) => r.sold },
            { key: "money", header: "Money in", numeric: true, render: (r: SizeRow) => money(r.money) },
          ]} />
      ) : (book?.variants || []).length > 0 && report.sold === 0 ? (
        <p className="rp-hint" role="status">No size or colour has sold in the last {REPORT_DAYS} days.</p>
      ) : null}
    </SectionCard>
  );
}
