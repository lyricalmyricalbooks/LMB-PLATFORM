// Stockroom › Record a sale, drawn by the admin itself as the v4 mockup (1d) shows it: the form kit's sections, the
// total in a rail and Record sale in the status bar. The parts and the save are the Sales records window's (SaleBasket.tsx,
// recordSale.ts), so a sale recorded here is the same row the stockroom has always kept.
import { useState } from "react";

import { fmt } from "@stockroom/money.js";
import { usePhotoFinder } from "../productPhotos";
import { Photo } from "../riso/board";
import { EmptyState, SecondaryButton } from "../riso/components";
import { Chips } from "../riso/popup";
import { FormField, FormPage, FormSection, StatusBar, SummaryRail, formStatus } from "../riso/FormKit";
import { copyWord, useShopWords } from "../shopWords";
import type { NativePageProps } from "./nativePages";
import { RecordsGate } from "./RecordsGate";
import { DayChips, SaleBuyer, SaleLines, SalePaid, SalePicker, useSaleBasket } from "./SaleBasket";
import { SaveNoteLine, useStockroomSave } from "./SaleWriter";
import { PAID_HOW, SALE_CHANNELS, blankAbout } from "./recordSale";
import type { StockroomRecords } from "./stockroomData";
import "./stockroom.css";
import "./sales.css";
import "./boards.css";
import { SHOP_CURRENCY } from "../moneySign";

export function ManualSale({ records: loaded, onOpen }: { records: StockroomRecords; onOpen?: NativePageProps["onOpen"] }) {
  const w = useShopWords();
  const [records, setRecords] = useState(loaded);
  const save = useStockroomSave((bookId, state) => setRecords((r) => ({ ...r, states: { ...r.states, [bookId]: state } })));
  const basket = useSaleBasket(records, save);
  const { about, tell, errors, lines, count } = basket;
  const photoOf = usePhotoFinder();
  const submit = async () => { if (await basket.submit()) basket.reset(); };

  if (!records.books.length) {
    return <EmptyState sketch="rows" tone="mint" icon="🧾" title={w("No books in the stockroom yet")} description={w("Add a book first, then record its sales here.")}
      action={onOpen ? <SecondaryButton onClick={() => onOpen("dashboard")}>{w("Open Stock and sales")}</SecondaryButton> : undefined} />;
  }
  const first = lines[0] && basket.bookOf(lines[0].bookId);
  const missing = lines.length ? 0 : 1;
  const dirty = (lines.length > 0 && records.books.length > 1) || JSON.stringify(about) !== JSON.stringify({ ...blankAbout(), date: about.date });
  const channel = SALE_CHANNELS.find((c) => c.value === about.chan)?.label || about.chan;
  const saidHow = PAID_HOW.find((h) => h.value === about.how);
  // What was sold and for how much, then how they paid, who bought it and when; the total in a mint rail, one status bar.
  return (
    <div className="rp-sr">
      <form key={basket.round} onSubmit={(e) => { e.preventDefault(); }}>
        <FormPage rail={
          <SummaryRail art="coins" tone="mint" title="Total" picture={first ? <span className="sb-railpic"><Photo src={photoOf({ id: first.id, title: first.title })} name={String(first.title || "")} /></span> : undefined}
            value={basket.total || fmt(0, SHOP_CURRENCY)} sub={`${count} ${copyWord(w, count)} · ${channel}`}
            rows={[...lines.flatMap((l) => { const left = basket.onHand(l.bookId); return left == null ? [] : [{ label: `${basket.bookOf(l.bookId)!.title} in stock`, value: `${left} → ${Math.max(0, left - (Number(l.qty) || 0))}` }]; }),
              ...(saidHow ? [{ label: "Paid", value: about.how === "other" ? about.howText.trim() || saidHow.label : saidHow.label }] : [])]}
            note="Stock drops as soon as you save." />
        }>
          <FormSection title="What was sold" description="Tap everything they bought. Tap again for one more."><SalePicker basket={basket} records={records} max={8} /></FormSection>
          <FormSection title="This sale" description="Change a price here for a discount."><SaleLines basket={basket} /></FormSection>
          <FormSection title="How they paid"><SalePaid basket={basket} /></FormSection>
          <FormSection title="Who bought it" description="Leave it empty if you don't know."><SaleBuyer basket={basket} /></FormSection>
          <FormSection title="When and where">
            <DayChips label="When" value={about.date} error={errors.about.date} onChange={(date) => tell({ date })} />
            <Chips label="Where" options={SALE_CHANNELS} value={about.chan} onChange={(chan) => tell({ chan })} />
            <FormField label="Order number" error={errors.about.num} hint="Optional.">{(a) => <input {...a} value={about.num} onChange={(e) => tell({ num: e.target.value })} />}</FormField>
            <FormField label="Note" error={errors.about.notes} hint="Optional, e.g. Saturday Market, stall 14.">
              {(a) => <textarea {...a} rows={2} value={about.notes} onChange={(e) => tell({ notes: e.target.value })} />}
            </FormField>
          </FormSection>
        </FormPage>
        <SaveNoteLine note={save.note} />
        <StatusBar status={formStatus({ missing, create: true, verb: "record", dirty })} primaryLabel="Record sale" busy={basket.saving}
          blocked={missing > 0} onBlocked={() => void basket.submit()} onPrimary={() => void submit()}
          onCancel={dirty ? () => basket.reset() : undefined} cancelLabel="Clear" />
      </form>
    </div>
  );
}

export function ManualPage({ onOpen }: NativePageProps) {
  return <RecordsGate what="your books">{(records) => <ManualSale records={records} onOpen={onOpen} />}</RecordsGate>;
}
