// The fuller till's three small windows: Who's buying? (find a customer), Hold this sale, and Who's selling?
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, PauseCircle, Search, Smile, UserPlus, Users, X } from "lucide-react";

import { cleanCardCode } from "../../../shared/shopCard";
import { plainError } from "../plainError";
import { Initials } from "../riso/board";
import { ScanBarcodeButton } from "../ScanBarcodeButton";
import { Dialog, PrimaryButton, SecondaryButton, TextField } from "../riso/components";
import { SHOP_CURRENCY } from "../moneySign";
import { money } from "./till";
import { MAX_SELLERS, PEOPLE_SETTING, findPeople, goodEmail, withSeller, withoutSeller, type TillCan, type TillCustomer, type TillPerson } from "./tillCounter";
import { tillCounterApi } from "./tillCounterApi";
import { describeResult, stockroomWriteApi } from "./stockroomWrite";

const show = (minor: number) => money(minor / 100, SHOP_CURRENCY).replace(/\.00$/, "");
type Chip = { tone: "mint" | "apricot" | "lilac" | "plain"; text: string };
/** What someone can pay with, in a few short chips. Points show only when there is nothing better to say. */
export function canChips(can: TillCan): Chip[] {
  const sum = (list: { leftMinor: number }[]) => list.reduce((n, c) => n + c.leftMinor, 0);
  const chips: Chip[] = [];
  if (can.credit.length) chips.push({ tone: "mint", text: `${show(sum(can.credit))} credit` });
  if (can.cards.length) chips.push({ tone: "apricot", text: `${show(sum(can.cards))} gift card` });
  if (can.rewards.length) chips.push({ tone: "lilac", text: `${show(can.rewards[0].minor)} reward` });
  if (!chips.length && can.points && can.points.points > 0) chips.push({ tone: "plain", text: `${can.points.points} points` });
  return chips;
}
/** The line under the customer's name in the cart. */
export function canLine(can: TillCan | "loading" | "failed" | null, who: TillCustomer): string {
  if (can === "loading") return "Looking up what they can use…";
  if (!can || can === "failed") return "Their credit can't be checked right now";
  return canChips(can).map((c) => c.text.replace(/ credit$/, " store credit")).join(", ") || (who.name ? who.email : "Nothing to use yet");
}

function Found({ name, query }: { name: string; query: string }) {
  const at = name.toLowerCase().indexOf(query.trim().toLowerCase());
  return at < 0 || !query.trim() ? <>{name}</> : <>{name.slice(0, at)}<mark>{name.slice(at, at + query.trim().length)}</mark>{name.slice(at + query.trim().length)}</>;
}

export function FindCustomer({ online, onClose, onPick, onCard }: { online: boolean; onClose: () => void; onPick: (who: TillCustomer, can?: TillCan) => void; /** A shop card was scanned; left out where the shop has no card. */ onCard?: (code: string) => void }) {
  const [people, setPeople] = useState<TillPerson[] | "loading" | "failed">("loading");
  const [query, setQuery] = useState("");
  const [cans, setCans] = useState<Record<string, TillCan>>({});
  const [fresh, setFresh] = useState<{ name: string; email: string } | null>(null);
  const [warn, setWarn] = useState("");
  useEffect(() => { let alive = true; tillCounterApi.people().then((p) => { if (alive) setPeople(p); }, (e) => { console.warn("[admin] till customers", e); if (alive) setPeople("failed"); }); return () => { alive = false; }; }, []);
  const found = useMemo(() => (Array.isArray(people) ? findPeople(people, query) : []), [people, query]);
  // The first three show what they can use, once the typing pauses. Each person is asked about once.
  const seen = useRef(new Set<string>());
  useEffect(() => {
    if (!online) return;
    const t = window.setTimeout(() => {
      for (const p of found.slice(0, 3)) {
        if (seen.current.has(p.email)) continue;
        seen.current.add(p.email);
        tillCounterApi.look(p.email).then((c) => setCans((all) => ({ ...all, [p.email]: c })), () => seen.current.delete(p.email));
      }
    }, 450);
    return () => window.clearTimeout(t);
  }, [found, online]);
  const startNew = () => { const q = query.trim(); setFresh(q.includes("@") ? { name: "", email: q } : { name: /\d/.test(q) ? "" : q, email: "" }); };
  const addNew = () => {
    if (!fresh) return;
    if (!goodEmail(fresh.email)) { setWarn("Check the email address."); return; }
    onPick({ name: fresh.name.replace(/\s+/g, " ").trim().slice(0, 120), email: fresh.email.trim() });
  };
  if (fresh) return (
    <Dialog open onClose={onClose} title="Someone new" description="Their sales, credit and points stay together under this email." mark={{ icon: <UserPlus size={20} aria-hidden />, tone: "lilac" }}
      footer={<><SecondaryButton onClick={() => { setFresh(null); setWarn(""); }}>Back</SecondaryButton><PrimaryButton onClick={addNew}>Add to the sale</PrimaryButton></>}>
      <form className="rp-till-new" onSubmit={(e) => { e.preventDefault(); addNew(); }}>
        <TextField label="Name" autoComplete="off" autoFocus={!fresh.name} maxLength={120} value={fresh.name} onChange={(e) => setFresh({ ...fresh, name: e.target.value })} />
        <TextField label="Email" type="email" inputMode="email" autoComplete="off" autoFocus={!!fresh.name} value={fresh.email} error={warn || undefined} onChange={(e) => { setFresh({ ...fresh, email: e.target.value }); setWarn(""); }} />
        <p>This doesn't add them to your newsletter.</p>
        <button type="submit" hidden />
      </form>
    </Dialog>
  );
  return (
    <Dialog open onClose={onClose} savesItself title="Who's buying?" description="Search by name, email or phone." mark={{ icon: <Users size={20} aria-hidden />, tone: "lilac" }}
      footer={<SecondaryButton onClick={onClose}>Carry on without a name</SecondaryButton>}>
      <div className="rp-till-find">
        <label className="rp-till-findbox"><Search size={20} aria-hidden /><input type="search" autoFocus autoComplete="off" aria-label="Name, email or phone" placeholder="Name, email or phone" value={query}
          onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            const card = onCard ? cleanCardCode(query) : "";
            if (card) onCard?.(card); else if (found.length) onPick({ name: found[0].name, email: found[0].email }, cans[found[0].email]);
          }} /></label>
        {onCard && <ScanBarcodeButton label="Scan their card" title="Scan their card" description="Hold the code on their phone inside the picture. Their name fills in by itself." qr={cleanCardCode} onCode={onCard} />}
        {found.length > 0 && (
          <ul>
            {found.map((p) => (
              <li key={p.email}>
                <button type="button" onClick={() => onPick({ name: p.name, email: p.email }, cans[p.email])}>
                  <Initials name={p.name || p.email} size={48} />
                  <span className="rp-till-person"><strong><Found name={p.name || p.email} query={query} /></strong>{p.name && <span><Found name={p.email} query={query} /></span>}</span>
                  <span className="rp-till-chips">{cans[p.email] && canChips(cans[p.email]).slice(0, 2).map((c) => <b key={c.text} data-tone={c.tone}>{c.text}</b>)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {found.length === 0 && (
          <p className="rp-till-findnote" role="status">{people === "loading" ? "Getting your customers…" : people === "failed" ? "Your customer list didn't load. You can still add someone by email."
            : query.trim().length < 2 ? "Start typing to find them." : `Nobody matches “${query.trim()}” yet.`}</p>
        )}
        <button type="button" className="rp-till-newbtn" onClick={startNew}><span aria-hidden="true"><UserPlus size={22} /></span><span><strong>Someone new</strong><span>Just a name and an email</span></span></button>
      </div>
    </Dialog>
  );
}

export function HoldDialog({ onClose, onHold }: { onClose: () => void; onHold: (name: string) => void }) {
  const [name, setName] = useState("");
  const go = () => onHold(name.replace(/\s+/g, " ").trim().slice(0, 40) || "Someone");
  return (
    <Dialog open onClose={onClose} savesItself size="sm" title="Hold this sale" mark={{ icon: <PauseCircle size={20} aria-hidden />, tone: "lilac" }}
      footer={<><SecondaryButton onClick={onClose}>Cancel</SecondaryButton><PrimaryButton onClick={go}>Hold it</PrimaryButton></>}>
      <form className="rp-till-holdform" onSubmit={(e) => { e.preventDefault(); go(); }}>
        <TextField label="Who is it for?" hint="A name, or anything you'll recognise. It waits on this device." autoFocus autoComplete="off" maxLength={40} placeholder="Blue coat" value={name} onChange={(e) => setName(e.target.value)} />
      </form>
    </Dialog>
  );
}

export function WhoSells({ names, now, sold, onClose, onPick, onNames }: {
  names: string[]; now: string; sold: Record<string, number>; onClose: () => void; onPick: (name: string) => void; onNames: (value: unknown) => void;
}) {
  const [adding, setAdding] = useState(!names.length);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [warn, setWarn] = useState("");
  const save = async (mutate: (current: unknown) => unknown, after: () => void) => {
    if (busy) return;
    setBusy(true); setWarn("");
    try {
      const result = await stockroomWriteApi.updateSetting(PEOPLE_SETTING, mutate);
      if (result.status === "saved" || result.status === "unchanged") { onNames((result as { value: unknown }).value); after(); }
      else setWarn(describeResult(result).text);
    } catch (e) { setWarn(plainError(e, "The name wasn't saved")); }
    setBusy(false);
  };
  const clean = name.replace(/\s+/g, " ").trim();
  const add = () => { if (clean) void save(withSeller(clean), () => { setName(""); setAdding(false); if (!names.length) onPick(clean); }); };
  return (
    <Dialog open onClose={onClose} title="Who's selling?" description={names.length ? "Tap your name. Sales count as yours until someone else does." : "Add the people who sell, and End of day shows who sold what."}
      mark={{ icon: <Smile size={20} aria-hidden />, tone: "lilac" }}
      footerStart={names.length > 0 && !adding ? <SecondaryButton onClick={() => setRemoving(!removing)}>{removing ? "Done" : "Remove a name"}</SecondaryButton> : undefined}
      footer={adding
        ? <><SecondaryButton onClick={() => (names.length ? setAdding(false) : onClose())}>Cancel</SecondaryButton><PrimaryButton disabled={busy || !clean} onClick={add}>{busy ? "Saving…" : "Add"}</PrimaryButton></>
        : <SecondaryButton disabled={names.length >= MAX_SELLERS} onClick={() => { setAdding(true); setRemoving(false); }}>Add a person</SecondaryButton>}>
      <div className="rp-till-sellers">
        {adding
          ? <form onSubmit={(e) => { e.preventDefault(); add(); }}><TextField label="Their name" autoFocus autoComplete="off" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} /></form>
          : (
            <ul>
              {names.map((n) => (
                <li key={n}>
                  <button type="button" aria-pressed={removing ? undefined : n === now} disabled={busy} aria-label={removing ? `Remove ${n}` : undefined}
                    onClick={() => (removing ? void save(withoutSeller(n), () => setRemoving(names.length > 1)) : onPick(n === now ? "" : n))}>
                    <Initials name={n} size={76} />
                    <strong>{n}</strong>
                    <span>{sold[n] ? `${sold[n]} ${sold[n] === 1 ? "sale" : "sales"} today` : "Not yet today"}</span>
                    {(removing || n === now) && <i aria-hidden="true">{removing ? <X size={16} strokeWidth={3} /> : <Check size={16} strokeWidth={3} />}</i>}
                  </button>
                </li>
              ))}
            </ul>
          )}
        {warn && <p className="rp-till-sheet-warn" role="alert">{warn}</p>}
      </div>
    </Dialog>
  );
}
