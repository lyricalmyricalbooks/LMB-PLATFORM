// A file dropped in the chat: the card that says what it is, and the window that brings its lines in (filesIn.ts).
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { adminApi } from "../api";
import { readBookingSetup } from "../bookingsApi";
import { sellsServices } from "../../../shared/shopSells";
import { useShopSells } from "../shopWords";
import { bringIn, fileIs, fileLater, importClosed, type HelperMessage, type Importing } from "./chat";
import { helperData } from "./data";
import { PAPER_KINDS, SHEET_KINDS, type FileKind } from "./filesIn";
import { plainName } from "./heldFiles";
import { Lead } from "./tiles";

const BookImportDialog = lazy(() => import("../BookImportDialog").then((m) => ({ default: m.BookImportDialog })));
const CustomerMoveDialog = lazy(() => import("../ShopMoveDialogs").then((m) => ({ default: m.CustomerMoveDialog })));
const PastOrdersDialog = lazy(() => import("../PastOrdersDialog").then((m) => ({ default: m.PastOrdersDialog })));
const DiscountMoveDialog = lazy(() => import("../DiscountMoveDialog").then((m) => ({ default: m.DiscountMoveDialog })));
const ServiceImportDialog = lazy(() => import("../ServiceImportDialog").then((m) => ({ default: m.ServiceImportDialog })));
const GiftCardImport = lazy(() => import("../GiftCards").then((m) => ({ default: m.ImportDialog })));

const WHAT: Partial<Record<FileKind, string>> = {
  products: "a list of products", customers: "a list of customers", orders: "orders you’ve already sent", discounts: "discount codes", giftcards: "gift cards", services: "services", posts: "blog posts",
};
const GO: Partial<Record<FileKind, string>> = {
  products: "Check and bring them in", customers: "Check and bring them in", orders: "Check and add them", discounts: "Check and add them", giftcards: "Check and add them", services: "Check and add them", posts: "Open Move your shop",
};
const NEXT: Partial<Record<FileKind, string>> = {
  products: "You see every line first. New ones are saved as drafts.", customers: "You see who is on it first. Nobody gets an email.", orders: "They’re added to your records only. Stock and money stay as they are.",
  discounts: "You see each code first, then they work at checkout.", giftcards: "You see each card and its balance first.", services: "You see each service and its price first.", posts: "Blog posts come in there, as drafts. Choose this file again.",
};

export function FileCardView({ message, busy, onOpenTab }: { message: HelperMessage; busy: boolean; onOpenTab: (tab: string) => void }) {
  const file = message.file!, open = file.status === undefined && (file.waits || !file.kind);
  const kinds = file.sheet ? SHEET_KINDS : PAPER_KINDS;
  // A receipt or a slip already has its own card above this one: only a quiet way to say it is something else.
  const other = (
    <label className="hp-file-kind">
      <span>{file.kind ? "Something else?" : "What is it?"}</span>
      <select className="rp-input" disabled={busy} value={file.kind} onChange={(e) => void fileIs(message.id, e.target.value as FileKind)}>
        {!file.kind && <option value="">Choose one</option>}
        {kinds.map(([kind, label]) => <option key={kind} value={kind}>{label}</option>)}
      </select>
    </label>
  );
  if (file.kind && !file.waits && !file.status) return message.open?.finish?.status || (message.stock && message.stock.status !== "proposed") ? null : other;
  if (file.status && !file.sheet) return null;
  const what = file.kind && WHAT[file.kind];
  return (
    <div className="hp-card" data-status={file.status === "in" ? "done" : undefined} data-strip={file.status === "in" ? "done" : undefined}>
      <Lead tone={file.status === "in" ? "mint" : file.status ? "plain" : file.kind ? "sky" : "apricot"} done={file.status === "in"} title={file.status === "in" ? `Brought in: ${file.name}` : what ? `${/^an? /.test(what) ? "This is" : "These are"} ${what}` : "I can’t tell what this is"} note={file.status === "in" ? undefined : `${plainName(file.name)}${file.lines ? `, ${file.lines.toLocaleString("en")} line${file.lines === 1 ? "" : "s"}` : ""}`} />
      {open && file.kind && <p className="hp-file-next">{NEXT[file.kind]}</p>}
      {message.error && <p className="hp-error" role="alert">{message.error}</p>}
      {open && <div className="hp-acts">
        {file.kind && <button type="button" className="rp-btn rp-btn-primary rp-btn-sm" disabled={busy} onClick={() => { if (file.kind === "posts") onOpenTab("move"); else bringIn(message.id); }}>{GO[file.kind]}</button>}
        {file.kind && <button type="button" className="rp-btn rp-btn-secondary rp-btn-sm" disabled={busy} onClick={() => fileLater(message.id)}>Not now</button>}
        {other}
      </div>}
    </div>
  );
}

/** The window that reads this list, over the chat. Some match against what the shop already has, so that is read first. */
function Window({ file, kind }: Importing) {
  const services = sellsServices(useShopSells());
  const [have, setHave] = useState<any[] | null>(null);
  const [failed, setFailed] = useState(false);
  const saved = useRef<number | boolean>(kind === "products" ? 0 : false);
  useEffect(() => {
    let current = true;
    const read: Promise<any[]> = kind === "products" ? helperData.books()
      : kind === "discounts" ? adminApi.getDiscounts().then((d) => d.filter((x: any) => x.code).map((x: any) => String(x.code)))
        : kind === "services" ? readBookingSetup().then((s) => s.services.map((x) => x.name)) : Promise.resolve([]);
    read.then((x) => { if (current) setHave(x); }, () => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [file, kind]);
  useEffect(() => { if (failed) importClosed(false, "I couldn’t read what your shop has already, so nothing was brought in. Check your connection and try again."); }, [failed]);
  if (!have) return null;
  const onClose = () => importClosed(saved.current), onDone = () => { saved.current = true; };
  if (kind === "products") return <BookImportDialog books={have} initialFile={file} onClose={onClose} onDone={(ids) => { saved.current = ids.length; }} />;
  if (kind === "customers") return <CustomerMoveDialog services={services} initialFile={file} onClose={onClose} onDone={onDone} />;
  if (kind === "orders") return <PastOrdersDialog initialFile={file} onClose={onClose} onDone={onDone} />;
  if (kind === "discounts") return <DiscountMoveDialog existing={have} initialFile={file} onClose={onClose} onDone={onDone} />;
  if (kind === "services") return <ServiceImportDialog existing={have} initialFile={file} onClose={onClose} onDone={onDone} />;
  if (kind === "giftcards") return <GiftCardImport initialFile={file} onClose={onClose} onDone={onDone} />;
  return null;
}
export const ListWindow = ({ importing }: { importing: Importing }) => <Suspense fallback={null}><Window key={importing.file.name + importing.from} {...importing} /></Suspense>;
