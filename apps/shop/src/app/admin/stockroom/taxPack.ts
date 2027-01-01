// The year's tax pack as one zip: reports, ledger, sales tax and every receipt. Made here for Reports and for the Helper.
import { saveFile, zipStored } from "../xlsxWriter";
import type { StockroomRecords } from "./stockroomData";
import { ledgerCsvFile, sourcesOf, taxCenterModel } from "./moneyReports";
import { taxPackFiles } from "./moneyStatements";
import type { ShopSalesTax } from "./salesTaxOwed";
import { withTaxInUse } from "./inPersonTax";
import { taxSeasonExport } from "./taxSeason";
import { yearReportCsv } from "./yearReport";

/** A shop's name as the start of a file name. */
export const fileStart = (name: string) => name.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_|_$/g, "") || "Shop";

export async function downloadTaxPack({ records, orders, year, today, pressName, now, onReceipt, salesTax, settings }: {
  records: StockroomRecords; orders: Record<string, any>[] | null; year: string; today: string; pressName: string; now?: Date; onReceipt?: (at: number, of: number) => void;
  /** The Sales tax answers, once the shop collects. */ salesTax?: ShopSalesTax | null; /** The shop's settings: the tax in use on till and fair sales (inPersonTax.ts), as its returns in this pack count it. */ settings: Record<string, any> | null;
}): Promise<{ tone: "ok" | "warn"; text: string }> {
  const sources = sourcesOf(records), model = taxCenterModel(sources, year, now), ready = !!orders;
  const taxInput = { books: records.books as Record<string, any>[], states: sources.states, taxCenter: sources.taxCenter, fxRateCache: sources.fxRateCache, serviceSales: sources.serviceSales };
  const { files, receipts } = taxPackFiles({
    records, sources, orders, today, pressName, year, salesTax,
    yearReport: yearReportCsv(taxInput, year), taxSeason: taxSeasonExport(withTaxInUse(taxInput, settings, model.baseCurrency, records.itemTax), year, { pressName, today }), ledger: ledgerCsvFile(model.rows, model.baseCurrency, now),
  });
  const enc = new TextEncoder();
  const out: [string, Uint8Array][] = files.map((f) => [f.path, enc.encode(f.text)]);
  let missed = 0;
  for (let i = 0; i < receipts.length; i++) {
    onReceipt?.(i + 1, receipts.length);
    try {
      const res = await fetch(receipts[i].url);
      if (!res.ok) throw new Error(String(res.status));
      out.push([receipts[i].path, new Uint8Array(await res.arrayBuffer())]);
    } catch { missed += 1; }
  }
  if (missed) out.push(["09 Receipts that didn't download.txt", enc.encode(`${missed} receipt ${missed === 1 ? "file" : "files"} couldn't be read while this pack was made. Download the pack again, or open them from Expenses and receipts.`)]);
  saveFile(`${fileStart(pressName)}_Tax_pack_${year}.zip`, zipStored(out), "application/zip");
  const got = receipts.length - missed;
  const parts = [`${files.length} files${got ? ` and ${got} ${got === 1 ? "receipt" : "receipts"}` : ""}.`];
  if (missed) parts.push(`${missed} ${missed === 1 ? "receipt" : "receipts"} didn't download; the pack says which.`);
  if (!ready) parts.push("Website orders didn't load, so the sales tax file is empty.");
  return { tone: missed || !ready ? "warn" : "ok", text: `Downloaded: ${parts.join(" ")}` };
}
