// Admin › Rentals (beta, R1; LMB-PLATFORM plan "Four more ways to sell"). Things the shop rents out by the hour or the
// day, a week's timeline per unit, and the rentals coming up with their steps (picked up, returned, cancel with refund),
// in the Colophon bento look (bookings.css tiles + rentals.css, tokens only). Shown only when Rentals is on for the
// shop (both switches, Dashboard.tsx). Every read and change goes through the server (rentalsApi.ts).
import { TileArt } from "./riso/tileArt";
import { useEffect, useMemo, useState } from "react";
import { CalendarClock, Camera, Check, Copy, CreditCard, ExternalLink, Link2, PackageOpen, Pencil, Plus, Send, Trash2, Undo2, Wrench } from "lucide-react";
import toast from "react-hot-toast";
import { Drawer, EmptyState, ErrorState, GhostButton, LoadingState, PageActions, PrimaryButton, SecondaryButton, SelectField, StatusBadge, TextField, useConfirm, PageBadge, ActionMenu } from "./riso/components";
import { Bars, Board, BoardTile, Initials, ListCard, TileList, TileRow } from "./riso/board";
import { monthBars } from "./riso/monthBars";
import { MoreMenu } from "./riso/calm";
import { Palette } from "lucide-react";
import { openInDesigner } from "./studioBridge";
import { WebsiteVisibilityBar } from "./WebsiteVisibilityBar";
import { ItemWindow } from "./RentalWindow";
import { useWriteOn } from "./featuresApi";
import { WritePeople } from "./WritePeople.tsx";
import { rentalIdeas } from "./writePeople";
import { StartWindow } from "./riso/makeWindow";
import { rentalsAdmin, type AdminRental, type RentalsList } from "./rentalsApi";
import { blankItem, clockText, copyItem,  FEE_REASONS, formFromItem, isLate, lengthWords, momentText, moneyLines, priceLine, recentlyBack, rentalTotals, statusOf, timelineRows, UNIT_STATES, unitStateOf, unitsLine, whenText, type ItemForm, type UnitState } from "./rentalsView";
import { moneyText, priceMinorOf } from "./eventsView";
import { MAX_ITEMS, type RentalItem } from "../../shared/rentalRules";
import { MONEY_SIGN, SHOP_CURRENCY } from "./moneySign";
import "./bookings.css";
import "./rentals.css";

const problemOf = (err: unknown, fallback: string) => (err instanceof Error && err.message ? err.message : fallback);
const DAY_MS = 86_400_000;
const WINDOW_DAYS = 7;

export function Rentals({ settings }: { settings?: any } = {}) {
  const [data, setData] = useState<RentalsList | null>(null);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<ItemForm | null>(null);
  const [starting, setStarting] = useState(false);
  const [busy, setBusy] = useState("");
  const [confirm, confirmNode] = useConfirm();
  const [asking, setAsking] = useState<{ rental: AdminRental; kind: "fee" | "link" } | null>(null);
  const canWrite = useWriteOn();
  const [writing, setWriting] = useState<AdminRental | null>(null);
  const [unitsOf, setUnitsOf] = useState<RentalItem | null>(null);

  const reload = () => rentalsAdmin<RentalsList>("list")
    .then((answer) => { setData(answer); setError(""); })
    .catch((err) => setError(problemOf(err, "Your rentals didn't load.")));
  useEffect(() => { void reload(); }, []);
  const nowMs = useMemo(() => Date.now(), [data]);

  if (error && !data) return <ErrorState title="Your rentals didn't load" description={error} onRetry={() => { void reload(); }} />;
  if (!data) return <LoadingState label="Opening your rentals…" />;

  const currency = data.currency || SHOP_CURRENCY;
  const money = (minor: number) => moneyText(minor, currency);
  const totals = rentalTotals(data.rentals, nowMs);
  const months = monthBars(data.rentals.filter((r) => r.paidAt).map((r) => ({ at: r.paidAt, minor: r.chargedMinor - r.refundedMinor })), money);
  const fromMs = new Date(new Date(nowMs).toDateString()).getTime();
  const toMs = fromMs + WINDOW_DAYS * DAY_MS;
  const coming = data.rentals.filter((r) => r.status !== "cancelled" && r.status !== "returned");
  const out = data.rentals.filter((r) => r.status === "out").sort((a, b) => a.endMs - b.endMs).slice(0, 3);
  const next = data.rentals.filter((r) => r.status === "paid" && r.startMs > nowMs && r.startMs < nowMs + 7 * DAY_MS).sort((a, b) => a.startMs - b.startMs).slice(0, 3);
  const back = recentlyBack(data.rentals, nowMs);
  // The first item has nothing to copy, so it opens straight on the empty form.
  const startNew = () => (data.items.length ? setStarting(true) : setEditing(blankItem()));
  const row = (r: AdminRental) => <RentalRow key={r.id} r={r} zone={data.zone} money={money} nowMs={nowMs} busy={busy} onStep={(op) => { void step(r, op); }} onAsk={(kind) => setAsking({ rental: r, kind })} onWrite={canWrite ? () => setWriting(r) : undefined} />;
  const late = canWrite && out.find((r) => isLate(r, nowMs) && r.email);

  const step = async (r: AdminRental, op: "pickedUp" | "returned" | "cancel") => {
    if (op === "cancel") {
      const ok = await confirm({
        title: `Cancel ${r.name}'s rental?`,
        message: `${money(r.chargedMinor)} goes back to their card and they get an email. This can't be undone.`,
        confirmLabel: "Cancel and refund",
      });
      if (!ok) return;
    }
    setBusy(`${op}:${r.id}`);
    try {
      await rentalsAdmin(op, { id: r.id });
      toast.success(op === "pickedUp" ? "Marked as picked up." : op === "returned" ? "Marked as returned." : "Cancelled and refunded.");
      await reload();
    } catch (err) {
      toast.error(problemOf(err, "That didn't save just now. Please try again."));
    } finally {
      setBusy("");
    }
  };
  const remove = async (item: RentalItem) => {
    if (!(await confirm({ title: `Delete ${item.name}?`, message: "It comes off your Rentals page. Past rentals stay in your records.", confirmLabel: "Delete" }))) return;
    try { await rentalsAdmin("deleteItem", { id: item.id }); toast.success("Deleted."); await reload(); } catch (err) { toast.error(problemOf(err, "That didn't delete just now.")); }
  };

  return (
    <div className="bkg-page rnt-page">
      <PageActions>
        <MoreMenu actions={[
          { label: "View Rentals page", icon: <ExternalLink size={16} aria-hidden />, onSelect: () => { window.open("/rentals", "_blank", "noopener"); } },
          { label: "Design this page", icon: <Palette size={16} aria-hidden />, onSelect: () => openInDesigner({ templateId: "rentalsPage", leftTab: "sections" }) },
        ]} />
        <PrimaryButton icon={<Plus size={16} aria-hidden />} onClick={startNew} disabled={data.items.length >= MAX_ITEMS}>New item</PrimaryButton>
      </PageActions>

      <PageBadge beta />

      <Board label="At a glance">
        <BoardTile title="Out now" tone={totals.late ? "apricot" : "mint"} aside={totals.late ? `${totals.late} late back` : totals.out ? "All on time" : undefined}>
          <p className="rp-btile-big" data-size={totals.out ? undefined : "words"}>{totals.out || "Everything is in"}</p>
          {out.length > 0 ? <TileList label="Out now, first due back">{out.map((r) => <TileRow key={r.id} media={<Initials name={r.name} plain />} name={r.name} note={`${r.itemName}, ${isLate(r, nowMs) ? "was due" : "back"} ${momentText(r.endMs, data.zone)}`} />)}</TileList>
            : <p className="rp-btile-note">Mark a rental picked up and it shows here until it's back.</p>}
          {late && <div className="rp-btile-foot"><SecondaryButton size="sm" onClick={() => setWriting(late)}>Ask {late.name.split(" ")[0]} for it back</SecondaryButton></div>}
        </BoardTile>
        <BoardTile title="To hand out" aside={totals.coming > 3 ? `${totals.coming} in 7 days` : "Next 7 days"} tone="sky" phone>
          {next.length ? <TileList label="To hand out in the next 7 days">{next.map((r) => <TileRow key={r.id} media={<Initials name={r.name} plain />} name={r.name} note={`${r.itemName}, ${momentText(r.startMs, data.zone)}`} />)}</TileList>
            : <p className="rp-btile-empty">Nothing to hand out this week.</p>}
        </BoardTile>
        <BoardTile title="Taken this month" art={months.length ? undefined : "coins"}>
          <p className="rp-btile-big" data-size="money">{money(totals.monthMinor)}</p>
          {months.length ? <Bars label="Taken for rentals, month by month" bars={months} /> : <p className="rp-btile-note">for rentals</p>}
        </BoardTile>
      </Board>

      <div className="rnt-head">
        <h2 className="rnt-title">Items</h2>
        <p className="rnt-meta">{data.items.length} of {MAX_ITEMS} · the next {WINDOW_DAYS} days</p>
      </div>
      {data.items.length === 0 ? (
        <div className="bkg-tile">
          <EmptyState sketch="cards" icon={<PackageOpen size={24} aria-hidden />} title="Nothing to rent yet"
            description="Add something people can rent: a camera, a bike, a room. Set its price by the hour or the day, how many you have, and the time you need to clean it between rentals."
            action={<PrimaryButton icon={<Plus size={16} aria-hidden />} onClick={startNew}>New item</PrimaryButton>} />
        </div>
      ) : (
        <ul className="rnt-items" aria-label="Items">
          {data.items.map((item, i) => (
            <li key={item.id} className="bkg-tile rnt-item" data-hidden={item.status === "draft" || undefined}>
              <div className="rnt-item-pic" data-tone={(["apricot", "sky", "lilac"] as const)[i % 3]}>{item.photo ? <img src={item.photo} alt="" loading="lazy" decoding="async" /> : <><TileArt name={(["key", "calendar", "clock"] as const)[i % 3]} />
                <SecondaryButton size="sm" icon={<Camera size={15} aria-hidden />} onClick={() => setEditing(formFromItem(item))} aria-label={`Add a photo of ${item.name}`}>Add a photo</SecondaryButton></>}</div>
              <div className="rnt-item-top">
                <div>
                  <div className="rnt-item-name">
                    <h3>{item.name}</h3>
                    {item.status === "draft" && <StatusBadge tone="neutral" glyph={false}>Hidden</StatusBadge>}
                  </div>
                  <p className="rnt-price">{priceLine(item, money)}</p>
                </div>
                <div className="rnt-actions">
                  <GhostButton icon={<Pencil size={16} aria-hidden />} onClick={() => setEditing(formFromItem(item))}>Edit</GhostButton>
                  <ActionMenu label={`More for ${item.name}`} actions={[
                    { label: "Units", icon: <Wrench size={16} aria-hidden />, onSelect: () => setUnitsOf(item) },
                    ...(data.items.length < MAX_ITEMS ? [{ label: "Copy", icon: <Copy size={16} aria-hidden />, onSelect: () => setEditing(copyItem(item)) }] : []),
                    { label: "Delete", tone: "danger" as const, icon: <Trash2 size={16} aria-hidden />, onSelect: () => { void remove(item); } },
                  ]} />
                </div>
              </div>
              <p className="rnt-meta">
                {unitsLine(item)}
                {item.cleanMinutes > 0 ? ` · ${item.cleanMinutes} min to clean` : ""} · open {clockText(item.opens)} to {clockText(item.closes)}
              </p>
              <Timeline item={item} rentals={data.rentals} fromMs={fromMs} toMs={toMs} nowMs={nowMs} zone={data.zone} />
            </li>
          ))}
        </ul>
      )}

      <div className="rnt-head">
        <h2 className="rnt-title">Coming up and out now</h2>
        <p className="rnt-meta">{coming.length === 1 ? "1 rental" : `${coming.length} rentals`}</p>
      </div>
      {coming.length === 0 ? (
        <div className="bkg-tile">
          <EmptyState inline icon={<CalendarClock size={24} aria-hidden />} title="No rentals coming up" description="When someone pays for a rental, it shows here with the unit to hand them." />
        </div>
      ) : (
        <ListCard label="Rentals"><ul className="rp-people" aria-label="Rentals">{coming.map(row)}</ul></ListCard>
      )}

      {back.length > 0 && (<>
        <div className="rnt-head">
          <h2 className="rnt-title">Back in the last two weeks</h2>
          <p className="rnt-meta">Charge a late or damage fee here, or ask for a payment</p>
        </div>
        <ListCard label="Rentals brought back"><ul className="rp-people" aria-label="Rentals brought back">{back.map(row)}</ul></ListCard>
      </>)}

      <WebsiteVisibilityBar feature="rentals" settings={settings} />

      {confirmNode}
      {asking && <MoneyDrawer rental={asking.rental} kind={asking.kind} money={money} onClose={() => setAsking(null)} onDone={() => { setAsking(null); void reload(); }} />}
      {writing && (() => { const lateOne = isLate(writing, nowMs); const ideas = rentalIdeas({ item: writing.itemName, status: writing.status, late: lateOne, due: momentText(writing.endMs, data.zone) });
        return <WritePeople title={lateOne ? `Ask ${writing.name} for it back` : `Write to ${writing.name}`} names={[writing.name]} people={1} about={`${writing.itemName}, ${whenText(writing, data.zone)}`} ideas={ideas} start={lateOne ? ideas[0] : undefined}
          send={(body) => rentalsAdmin("writeRenter", { id: writing.id, ...body })} onClose={() => setWriting(null)} />; })()}
      {unitsOf && <UnitsDrawer item={data.items.find((i) => i.id === unitsOf.id) || unitsOf} zone={data.zone} money={money} onClose={() => setUnitsOf(null)} onChanged={() => { void reload(); }} />}
      {starting && <StartWindow title="New item" description="Start from one you already rent out, or from an empty page." fresh="An empty item"
        cards={data.items.map((i) => ({ id: i.id, title: i.name, photo: i.photo || undefined, art: <TileArt name="key" />, note: `${priceLine(i, money)} · ${unitsLine(i)}` }))}
        onFresh={() => { setStarting(false); setEditing(blankItem()); }} onPick={(id) => { const i = data.items.find((x) => x.id === id); setStarting(false); if (i) setEditing(copyItem(i)); }} onClose={() => setStarting(false)} />}
      {editing && <ItemWindow start={editing} money={money} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); void reload(); }} />}
    </div>
  );
}

function RentalRow({ r, zone, money, nowMs, busy, onStep, onAsk, onWrite }: {
  r: AdminRental; zone: string; money: (m: number) => string; nowMs: number; busy: string;
  onStep: (op: "pickedUp" | "returned" | "cancel") => void; onAsk: (kind: "fee" | "link") => void; onWrite?: () => void;
}) {
  const status = statusOf(r);
  const late = isLate(r, nowMs);
  const lines = moneyLines(r, money);
  const afterPay = r.status === "paid" || r.status === "out" || r.status === "returned";
  return (
    <li className="rp-person rnt-row">
      <Initials name={r.name} />
      <div className="rnt-main">
        <div className="rnt-who">
          <strong>{r.name}</strong>
          <StatusBadge tone={late ? "danger" : status.tone} glyph={false}>{late ? "Late back" : status.label}</StatusBadge>
          {r.test && <StatusBadge tone="neutral" glyph={false}>Test</StatusBadge>}
        </div>
        <p className="rnt-when">{r.itemName}, unit {r.unit} · {whenText(r, zone)}</p>
        <p className="rnt-meta">{lengthWords(r)} · {r.email}</p>
        {lines.length > 0 && <ul className="rnt-money">{lines.map((l) => <li key={l}>{l}</li>)}</ul>}
        {(r.lateBy || 0) > 0 && (r.suggestedLateMinor || 0) > 0 && (
          <p className="rnt-late">{r.status === "returned" ? "Came back" : "Running"} {r.lateBy} {r.basis === "hour" ? (r.lateBy === 1 ? "hour" : "hours") : (r.lateBy === 1 ? "day" : "days")} late: the late fee would be {money(r.suggestedLateMinor || 0)}. Nothing is charged until you do it.</p>
        )}
      </div>
      <div className="rnt-side">
        <p className="rnt-amount">{money(r.chargedMinor)}{r.taxMinor > 0 && <small>includes {money(r.taxMinor)} tax</small>}</p>
        <div className="rnt-actions">
          {r.status === "paid" && <SecondaryButton icon={<Check size={16} aria-hidden />} busy={busy === `pickedUp:${r.id}`} onClick={() => onStep("pickedUp")}>Picked up</SecondaryButton>}
          {r.status === "out" && <SecondaryButton icon={<Undo2 size={16} aria-hidden />} busy={busy === `returned:${r.id}`} onClick={() => onStep("returned")}>Returned</SecondaryButton>}
          {afterPay && <ActionMenu size="sm" label={`More for ${r.name}'s rental`} actions={[
            ...(r.status === "paid" ? [{ label: "Mark returned", icon: <Undo2 size={16} aria-hidden />, onSelect: () => { if (!busy) onStep("returned"); } }] : []),
            ...(r.email && onWrite ? [{ label: late ? "Ask for it back" : "Write to them", icon: <Send size={16} aria-hidden />, onSelect: onWrite }] : []),
            ...(afterPay && r.card && (r.feeRoomMinor || 0) >= 50 ? [{ label: "Charge a fee", icon: <CreditCard size={16} aria-hidden />, onSelect: () => onAsk("fee") }] : []),
            ...(afterPay ? [{ label: "Ask for a payment", icon: <Link2 size={16} aria-hidden />, onSelect: () => onAsk("link") }] : []),
            ...(r.status === "paid" ? [{ label: "Cancel and refund", tone: "danger" as const, onSelect: () => { if (!busy) onStep("cancel"); } }] : []),
          ]} />}
        </div>
      </div>
    </li>
  );
}

/** Charge the kept card (never past the deposit) or send a pay link: always the owner's own tap. */
function MoneyDrawer({ rental, kind, money, onClose, onDone }: { rental: AdminRental; kind: "fee" | "link"; money: (m: number) => string; onClose: () => void; onDone: () => void }) {
  const room = rental.feeRoomMinor || 0;
  const suggested = kind === "fee" ? rental.suggestedLateMinor || 0 : 0;
  const [amount, setAmount] = useState(suggested ? (suggested / 100).toFixed(2) : "");
  const [reason, setReason] = useState<keyof typeof FEE_REASONS>(suggested ? "late" : "damage");
  const [note, setNote] = useState("");
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const minor = priceMinorOf(amount);
  const go = async () => {
    if (!Number.isInteger(minor) || minor < 50) { setProblem("Type an amount of at least 0.50, like 25 or 12.50."); return; }
    if (kind === "fee" && minor > room) { setProblem(`The deposit leaves ${money(room)} to charge. Ask for a payment for more.`); return; }
    setBusy(true);
    setProblem("");
    try {
      if (kind === "fee") await rentalsAdmin("chargeFee", { id: rental.id, amountMinor: minor, reason, note });
      else await rentalsAdmin("payLink", { id: rental.id, amountMinor: minor, note });
      toast.success(kind === "fee" ? `${money(minor)} charged. ${rental.name} gets an email saying why.` : `Pay link sent to ${rental.email}.`);
      onDone();
    } catch (err) {
      setProblem(problemOf(err, "That didn't go through just now. Nothing was charged."));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Drawer open onClose={onClose} title={kind === "fee" ? `Charge ${rental.name}'s card` : `Ask ${rental.name} for a payment`}
      footer={<><GhostButton onClick={onClose} disabled={busy}>Cancel</GhostButton><PrimaryButton onClick={() => { void go(); }} busy={busy}>{kind === "fee" ? `Charge ${Number.isInteger(minor) && minor > 0 ? money(minor) : "the fee"}` : "Send the pay link"}</PrimaryButton></>}>
      <div className="rnt-form">
        <p className="rnt-meta">{rental.itemName}, unit {rental.unit}. {kind === "fee"
          ? `${rental.card} is kept for up to ${money(room)} more. The charge goes through now and they get an email with the reason.`
          : "They get an email with a link to pay by card. It stays open for a day, and the payment shows here once it's made."}</p>
        {kind === "fee" && (
          <SelectField label="What it's for" value={reason} onChange={(e) => setReason(e.target.value as keyof typeof FEE_REASONS)}>
            {Object.entries(FEE_REASONS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
          </SelectField>
        )}
        <TextField label={`Amount (${MONEY_SIGN})`} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} hint={kind === "fee" && suggested ? `The late fee for ${rental.lateBy} ${rental.basis === "hour" ? "hours" : "days"} is ${money(suggested)}.` : undefined} />
        <TextField label="Note for them" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder={kind === "fee" ? "Cracked lens hood" : "Repair to the back wheel"} hint="Shown in their email. Optional." />
        {problem && <p className="rnt-problem" role="alert">{problem}</p>}
      </div>
    </Drawer>
  );
}

/** One row per unit across the window, each rental a bar; a unit out for repair is marked. */
function Timeline({ item, rentals, fromMs, toMs, nowMs, zone }: { item: RentalItem; rentals: AdminRental[]; fromMs: number; toMs: number; nowMs: number; zone: string }) {
  const rows = timelineRows(item, rentals, fromMs, toMs, nowMs);
  const days = Array.from({ length: WINDOW_DAYS }, (_, i) => new Intl.DateTimeFormat("en-CA", { timeZone: zone, weekday: "short", day: "numeric" }).format(new Date(fromMs + i * DAY_MS + DAY_MS / 2)));
  return (
    <div className="rnt-timeline" role="table" aria-label={`${item.name}: rentals in the next ${WINDOW_DAYS} days`}>
      <div className="rnt-tl-row rnt-tl-days" role="row">
        <span className="rnt-tl-unit" role="columnheader">Unit</span>
        <div className="rnt-tl-track rnt-tl-scale" role="columnheader">{days.map((d) => <span key={d}>{d}</span>)}</div>
      </div>
      {rows.map((row) => (
        <div key={row.unit} className="rnt-tl-row" role="row" data-repair={row.repair || row.gone || undefined}>
          <span className="rnt-tl-unit" role="rowheader">{row.unit}</span>
          <div className="rnt-tl-track" role="cell">
            {row.bars.map((b) => (
              <span key={b.rental.id} className="rnt-tl-bar" data-status={b.rental.status} data-late={b.late || undefined} style={{ left: `${b.left}%`, width: `${b.width}%` }}
                title={`${b.rental.name}, ${whenText(b.rental, zone)}`}>
                <span className="rnt-tl-label">{b.rental.name}</span>
              </span>
            ))}
            {row.bars.length === 0 && <span className="rnt-tl-free">{row.gone ? "Written off or sold" : row.repair ? "Out for repair" : "Free all week"}</span>}
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Each unit's state: rentable, out for repair, written off or sold. The server moves rentals still to come to another free
 * unit; any it can't are shown here first, and cancelled with a refund only when the owner says so.
 */
function UnitsDrawer({ item, zone, money, onClose, onChanged }: { item: RentalItem; zone: string; money: (m: number) => string; onClose: () => void; onChanged: () => void }) {
  const [busy, setBusy] = useState(0);
  const [stuck, setStuck] = useState<{ unit: number; state: UnitState; rentals: AdminRental[] } | null>(null);
  const units = Array.from({ length: item.units }, (_, i) => i + 1);
  const change = async (unit: number, state: UnitState, cancelStuck = false) => {
    setBusy(unit);
    try {
      const answer = await rentalsAdmin<{ moved: number; cancelled: number; failed: string[] }>("unitState", {
        itemId: item.id, unit, state: state === "writtenOff" || state === "sold" ? "gone" : state, why: state === "sold" ? "sold" : "writtenOff", cancelStuck,
      });
      setStuck(null);
      const bits = [`Unit ${unit}: ${UNIT_STATES[state].toLowerCase()}.`];
      if (answer.moved) bits.push(`${answer.moved === 1 ? "1 rental moved" : `${answer.moved} rentals moved`} to another unit.`);
      if (answer.cancelled) bits.push(`${answer.cancelled === 1 ? "1 rental" : `${answer.cancelled} rentals`} cancelled and refunded.`);
      if (answer.failed?.length) toast.error(`These couldn't be refunded, so they stay booked: ${answer.failed.join(", ")}.`);
      toast.success(bits.join(" "));
      onChanged();
    } catch (err) {
      const e = err as Error & { code?: string; stuck?: AdminRental[] };
      if (e.code === "stuck" && e.stuck) setStuck({ unit, state, rentals: e.stuck });
      else toast.error(problemOf(err, "That didn't save just now. Please try again."));
    } finally {
      setBusy(0);
    }
  };
  return (
    <Drawer open onClose={onClose} title={`${item.name}: units`} footer={<GhostButton onClick={onClose}>Done</GhostButton>}>
      <div className="rnt-form">
        <p className="rnt-meta">Take a unit out for repair, or mark it written off or sold. Its rentals still to come move to another free unit. Nothing is cancelled unless you say so.</p>
        <ul className="rnt-units" aria-label="Units">
          {units.map((unit) => {
            const state = unitStateOf(item, unit);
            const gone = state === "writtenOff" || state === "sold";
            return (
              <li key={unit} className="rnt-unit" data-state={state}>
                <strong>Unit {unit}</strong>
                {gone
                  ? <StatusBadge tone="neutral" glyph={false}>{UNIT_STATES[state]}</StatusBadge>
                  : (
                    <SelectField label={`Unit ${unit}`} hideLabel value={state} disabled={busy > 0} onChange={(e) => {
                      const next = e.target.value as UnitState;
                      if (next !== state) void change(unit, next);
                    }}>
                      {(Object.keys(UNIT_STATES) as UnitState[]).map((k) => <option key={k} value={k}>{UNIT_STATES[k]}</option>)}
                    </SelectField>
                  )}
              </li>
            );
          })}
        </ul>
        {stuck && (
          <div className="rnt-stuck" role="alert">
            <p><strong>To mark unit {stuck.unit} {UNIT_STATES[stuck.state].toLowerCase()}: {stuck.rentals.length === 1 ? "this rental has" : "these rentals have"} no other unit free at {stuck.rentals.length === 1 ? "its" : "their"} time:</strong></p>
            <ul>{stuck.rentals.map((r) => <li key={r.id}>{r.name}, {whenText(r, zone)} · {money(r.chargedMinor)}</li>)}</ul>
            <p className="rnt-meta">You can leave unit {stuck.unit} as it is, or cancel {stuck.rentals.length === 1 ? "it" : "them"}: the money goes back to the card and they get an email.</p>
            <div className="rnt-actions">
              <GhostButton onClick={() => setStuck(null)}>Leave it as it is</GhostButton>
              <PrimaryButton busy={busy === stuck.unit} onClick={() => { void change(stuck.unit, stuck.state, true); }}>Cancel and refund</PrimaryButton>
            </div>
          </div>
        )}
      </div>
    </Drawer>
  );
}

