// Settings › Shipping's Overview and Profiles (control room switch `newshipping`; design approved 27 December 2026): which
// page is open, the profiles still being worked on, and every save. The pages only draw (ShipOverview, ShipProfiles,
// ShipProfilePage); prices and rules are in shipWork.ts. Shops without the switch keep ShippingOverview and
// ProfilesWorkspace.
import { useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import { findCountry, regionCode } from "../../features/site/shippingZones";
import { adminApi } from "../api";
import { SHOP_COUNTRY } from "../moneySign";
import { useSettingsDirty } from "../settingsDirty";
import { friendlyError } from "../settingsLayout";
import type { ShippingIssue } from "../shippingHealth";
import { shipFromLine } from "../shippingStage";
import { useShopSells, useShopWords } from "../shopWords";
import { ShipDelete } from "./ShipDelete";
import { ShipOverview, type Ask } from "./ShipOverview";
import { ShipProfilePage } from "./ShipProfilePage";
import { ShipProfiles, ShipStart, Unfinished } from "./ShipProfiles";
import { focusOn, goTo } from "./shipParts";
import { GENERAL } from "./profilesWorkspace";
import { keepDrafts, readDrafts } from "./shipDrafts";
import { boxFor, contentOf, copyDraft, editDraft, goodsOf, isOffered, isRest, isWork, lostGoods, many, nameOf, noPrice, onToday, pickedSince, priceBox, readyProfile, restZone, settleDrafts, startProfile, tidyProfile, usualOf, type Draft, type Trouble } from "./shipWork";
import "./ship.css";

type Page = { at: "start" } | { at: "profile"; id: string; focus?: string; /** Opened from Overview: what to come back to there. */ from?: string } | null;
/** Back on the list, on the row it came from. */
const toRow = (id: string) => focusOn(id ? `shn-open-${id}` : "shn-new");
const toTop = () => { const el = document.querySelector("main"); el?.scrollIntoView?.({ block: "start" }); };

export function ShipDesk({ view, home: pressed, profiles: saved_, books, settings, live, carrierNote, refreshProfiles, reloadBooks, onView, onAddress }: {
  view: "overview" | "profiles"; /** Goes up each time a tab is pressed: an open profile closes. */ home: number; profiles: any[]; books: any[]; settings: any;
  live: string[]; carrierNote?: ShippingIssue; refreshProfiles: () => Promise<any> | void; reloadBooks: () => Promise<any> | void;
  onView: (view: "overview" | "profiles" | "carrier" | "local" | "returns") => void; onAddress: () => void;
}) {
  const w = useShopWords(), sells = useShopSells();
  const [page, setPage] = useState<Page>(null), [drafts, setAll] = useState<Record<string, Draft>>(readDrafts), [kept, setKept] = useState(true);
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [hit, setHit] = useState(""), [gone, setGone] = useState("");
  const [ask, setAsk] = useState<Ask>({ pick: "", qty: "1", dest: "" }), [last, setLast] = useState("");
  // Whether that page is still the one open when a save comes back: someone who moved on isn't pulled away.
  const at = useRef<Page>(null);
  useEffect(() => { at.current = page; return () => { at.current = null; }; }, [page]);
  const profiles = useMemo(() => saved_.map(tidyProfile), [saved_]), seen = useRef<any[] | null>(null), stored = useRef<Record<string, Draft>>({}), removing = useRef("");
  const goods = useMemo(() => goodsOf(books, profiles), [books, profiles]);
  const home = useMemo(() => { const at = settings?.location, cc = findCountry(at?.country)?.code || SHOP_COUNTRY; return regionCode(cc, at?.state) || cc; }, [settings?.location]);
  const sentFrom = shipFromLine(settings?.location) ? [settings.location.street, settings.location.city, settings.location.state].map((x: any) => String(x || "").trim()).filter(Boolean).join(", ") : "";
  const names = [...profiles.map(nameOf), ...Object.values(drafts).map((d) => String(d.p.name || ""))];

  const setDrafts = (fn: (all: Record<string, Draft>) => Record<string, Draft>) => setAll((was) => fn(was));
  const work = Object.fromEntries(Object.entries(drafts).filter(([, d]) => isWork(d)));
  useEffect(() => { const ok = keepDrafts(work, stored.current); setKept(ok); if (ok) stored.current = work; }, [drafts]);
  // Profiles and products move while a page is open, here or on another device: unfinished work follows them.
  useEffect(() => {
    let next = drafts;
    if (seen.current !== profiles) {
      seen.current = profiles;
      const { [removing.current]: _own, ...rest } = drafts, now = settleDrafts(rest, profiles);
      next = now.drafts;
      if (page?.at === "profile" && now.moved[page.id]) setPage({ ...page, id: now.moved[page.id], focus: undefined });
      if (now.gone.length) toast(`${now.gone[0]} was deleted somewhere else. Your changes are kept as a new profile.`);
    }
    next = Object.fromEntries(Object.entries(next).map(([id, d]) => [id, onToday(d, goods)]));
    if (Object.keys(next).length !== Object.keys(drafts).length || Object.entries(next).some(([id, d]) => drafts[id] !== d)) setAll(next);
  }, [profiles, goods]);
  useSettingsDirty("shipping-profiles", !kept && Object.keys(work).length > 0);
  useEffect(() => { if (pressed) leave(); }, [pressed]);
  useEffect(() => { if (view === "overview") setPage(null); }, [view]);

  const drop = (id: string) => setDrafts(({ [id]: _gone, ...rest }) => rest);
  /** Closes the page. Work that isn't finished stays; a profile that was only looked at leaves nothing behind. */
  function leave() {
    if (page?.at === "profile") { const d = drafts[page.id]; if (d && !isWork(d)) drop(page.id); }
    setPage(null); setError("");
  }
  /** Back where the page was opened from: that row on Overview, or the profile's row on Profiles. */
  function goBack(from: string | undefined, row: string, changed = "") {
    setPage(null); setLast(from || ""); setHit(from === undefined ? changed : changed && from); toTop();
    if (from === undefined) return toRow(row);
    onView("overview"); if (from) goTo(from); else focusOn("shn-overview");
  }
  const show = (to: Page) => {
    const next = to?.at === "profile" && view === "overview" ? { ...to, from: to.from || "" } : to;
    setPage(next); setError(""); setHit(""); if (view !== "profiles") onView("profiles"); toTop(); if (next?.at === "start") focusOn("shn-page"); };
  function open(id: string, change?: (d: Draft) => Draft, focus?: string, from?: string) {
    leave();
    const saved = profiles.find((p) => p.id === id), d = work[id] || (saved && editDraft(saved, goods));
    if (!d) return;
    setDrafts((all) => ({ ...all, [id]: change ? change(d) : d }));
    show({ at: "profile", id, focus, from });
  }
  /** From a price on Overview: straight to the box that holds it. */
  const openAt = (id: string, dest: string, from: string) => open(id, undefined, boxFor(work[id]?.p || profiles.find((p) => p.id === id), dest), from);
  const begin = (d: Draft, focus: string) => { leave(); setDrafts((all) => ({ ...all, [d.p.id]: d })); show({ at: "profile", id: d.p.id, focus }); };
  const start = (reason: string) => { const d = startProfile(reason, profiles, names, home, sells); begin(d, d.p.name && profiles.length ? "shn-pick" : "shn-name"); };
  const copy = (id: string) => {
    const from = page?.at === "profile" && page.id === id ? drafts[id]?.p : profiles.find((p) => p.id === id);
    if (!from) return;
    begin(copyDraft(from, names), "shn-pick");
    toast.success(w(`This is a copy of ${nameOf(from)}. Its books stayed where they were.`));
  };
  const reload = () => Promise.all([refreshProfiles(), reloadBooks()]);
  /** One small save that isn't a whole page; a failure says so and changes nothing here. */
  async function quick(what: string, save: () => Promise<unknown>, done?: string): Promise<boolean> {
    setBusy(true);
    try { await save(); await reload(); if (done) toast.success(done); return true; } catch (err) { toast.error(friendlyError(err, what)); return false; } finally { setBusy(false); }
  }

  async function save(id: string) {
    const d = drafts[id];
    if (!d || busy) return;
    setBusy(true); setError("");
    const ready = readyProfile(d.p), { id: _temp, ...fields } = ready;
    let to = d.isNew ? d.made || "" : id, wrote = false, moving = false;
    try {
      // What is saved now, not what this page read when it opened: a price changed on another device is never written over unseen.
      const now: any[] = ((await adminApi.getShippingProfiles()) as any[]).map(tidyProfile), usual = usualOf(now), theirs = now.find((p) => p.id === id), known = profiles.find((p) => p.id === id);
      const elsewhere = d.isNew ? (!to && !profiles.length && now.length ? "Delivery prices were set up somewhere else while you were here, so this is a second profile. Look it over, then save." : "")
        : !theirs ? `${nameOf(d.p)} was deleted somewhere else. Save again to make it as a new profile.` : contentOf(theirs) !== contentOf(known) ? `${nameOf(known)} was changed somewhere else while you were here. Look it over, then save.` : "";
      if (elsewhere) { await reload(); setBusy(false); setError(elsewhere); return; }
      if (d.isNew && !to) {
        // Checkout falls back to `general-profile`, or to whichever profile comes first. Before there is a second one, the
        // shop's usual prices take that id, so the new one can never become everybody's.
        if (usual && usual.id !== GENERAL) { await adminApi.keepUsualShippingProfile(usual.id); wrote = true; }
        to = (usual ? await adminApi.createShippingProfile(fields) : await adminApi.createUsualShippingProfile(fields)).id;
        // It exists from here on: if a later step fails, Save again carries on with it and never makes a second one.
        setDrafts((all) => (all[id] ? { ...all, [id]: { ...all[id], made: to } } : all));
      } else {
        await adminApi.updateShippingProfile(to, ready);
        if (!d.isNew) setDrafts((all) => (all[id] ? { ...all, [id]: { ...all[id], was: JSON.stringify({ p: { ...JSON.parse(all[id].was).p, ...ready }, picks: JSON.parse(all[id].was).picks }) } } : all));
      }
      wrote = true;
      const { add, removed } = pickedSince(d);
      if (usual && to !== usual.id && (add.length || removed.length)) { moving = true; await adminApi.assignProductsToShippingProfile(to, add, removed); }
    } catch (err) {
      setBusy(false);
      setError(moving && !d.isNew ? w(`${friendlyError(err, "move its books")} The prices are saved.`) : `${friendlyError(err, "save this profile")} Your changes are still here.`);
      if (wrote) void reload(); // part of it is saved: show the shop as it is now
      return;
    }
    await reload();
    setBusy(false); drop(id); goBack(at.current?.at === "profile" ? at.current.from : undefined, to, to);
    toast.success(d.isNew && profiles.length && !d.picks.length ? w(`${ready.name} is saved. Add books to it when you're ready.`) : `${ready.name} is saved. Customers see it now.`);
  }
  async function remove(id: string, to: string) {
    const p = profiles.find((x) => x.id === id), mine = goods.filter((g) => g.on === id), dest = profiles.find((x) => x.id === to);
    // Archived ones too: they come back with the prices the owner picked.
    const all = books.filter((b) => b.shippingProfileId === id).map((b) => b.id);
    removing.current = id;
    const ok = await quick("delete this profile", async () => { if (all.length && dest) await adminApi.assignProductsToShippingProfile(to, all); await adminApi.deleteShippingProfile(id); },
      w(`${nameOf(p)} is deleted.${mine.length ? ` ${many(mine.length, "book")} moved to ${nameOf(dest)}.` : ""}`));
    removing.current = "";
    if (ok) { setGone(""); drop(id); setPage(null); if (view !== "profiles") onView("profiles"); toRow(""); }
  }
  async function toss(id: string) {
    // A new one whose save stopped half way is already in the shop, with nothing on it: it goes too.
    const made = drafts[id]?.made;
    if (made && !(await quick("throw it away", () => adminApi.deleteShippingProfile(made)))) return;
    drop(id); toast.success("It's gone. Nothing changed for customers.");
  }
  function fix(t: Trouble) {
    if (t.fix === "new") return start("other");
    if (t.fix === "lost") { const usual = usualOf(profiles); return void quick("move them", () => adminApi.assignProductsToShippingProfile(usual.id, lostGoods(goods, profiles).map((g) => g.id)), "They're on your usual prices."); }
    if (!t.id) return;
    if (t.fix === "on") return open(t.id, (d) => ({ ...d, touched: true, p: { ...d.p, zones: d.p.zones.map((z: any) => (z.id === t.zone ? { ...z, rates: z.rates.map((r: any) => (isOffered({ ...r, enabled: true }) ? { ...r, enabled: true } : r)) } : z)) } }), `shn-${t.zone}-row`);
    if (t.fix === "rest") {
      const saved = profiles.find((p) => p.id === t.id), now = work[t.id] || editDraft(saved, goods), z = restZone(now, profiles);
      return open(t.id, (d) => (d.p.zones.some(isRest) ? d : { ...d, touched: true, p: { ...d.p, zones: [...d.p.zones, z] } }), `shn-${z.id}-base`);
    }
    const z = (work[t.id]?.p || profiles.find((p) => p.id === t.id))?.zones.find((x: any) => x.id === t.zone), first = z?.rates[0];
    open(t.id, undefined, t.fix === "place" ? "shn-addplace" : !z ? undefined : t.fix === "price" && (!first || (first.enabled !== false && noPrice(first))) ? priceBox(z) : `shn-${z.id}-row`);
  }

  const draft = page?.at === "profile" ? drafts[page.id] : undefined, going = profiles.find((p) => p.id === gone);
  return (
    <>
      {view === "overview" ? (
        <ShipOverview profiles={profiles} goods={goods} home={home} sentFrom={sentFrom} settings={settings} live={live} carrierNote={carrierNote} busy={busy} onAddress={onAddress} onTab={onView} ask={ask} onAsk={setAsk} hit={hit} last={last} onOpen={openAt} onFix={fix}
          unfinished={<Unfinished drafts={work} onCarryOn={(id) => open(id)} onToss={(id) => void toss(id)} />}
          onLeave={(t) => { const p = profiles.find((x) => x.id === t.id); if (p) void quick("keep that", () => adminApi.noteShippingProfile(p.id, { onlyThese: true }), `${nameOf(p)} stays as it is. You won't be asked again.`); }}
          onLooked={() => { const p = profiles[0]; void quick("keep that", () => adminApi.noteShippingProfile(p.id, { looked: true })); }} />
      ) : page?.at === "start" ? (
        <ShipStart profiles={profiles} goods={goods} onReason={start} onCopy={copy} onBack={() => { leave(); toRow(""); }} />
      ) : draft && page?.at === "profile" ? (
        <ShipProfilePage key={page.id} draft={draft} profiles={profiles} goods={goods} home={home} sentFrom={sentFrom} live={live} focus={page.focus} back={page.from === undefined ? "Profiles" : "Overview"} saving={busy} error={error}
          onChange={(fn) => { setError(""); setDrafts((all) => (all[page.id] ? { ...all, [page.id]: fn(all[page.id]) } : all)); }} onSave={() => void save(page.id)}
          onLater={() => { setDrafts((all) => ({ ...all, [page.id]: { ...all[page.id], touched: true } })); setError(""); goBack(page.from, ""); toast.success("It's kept here until you finish it."); }}
          onUndo={() => { const saved = profiles.find((p) => p.id === page.id); if (saved) { setDrafts((all) => ({ ...all, [page.id]: editDraft(saved, goods) })); setError(""); toast.success("Your changes are undone."); } }}
          onBack={() => { const stays = isWork(draft); leave(); goBack(page.from, draft.isNew ? "" : page.id); if (stays) toast.success("Your changes are kept here until you save them."); }}
          onCopy={() => copy(page.id)} onDelete={() => setGone(page.id)} onAddress={onAddress} />
      ) : (
        <ShipProfiles profiles={profiles} goods={goods} home={home} drafts={work} hit={hit} onNew={() => (profiles.length ? show({ at: "start" }) : start("other"))} onOpen={(id) => open(id)} onCarryOn={(id) => open(id)} onReason={start} onCopy={copy} onDelete={setGone}
          onToss={(id) => void toss(id)} />
      )}
      {going && <ShipDelete profile={going} profiles={profiles} goods={goods} home={home} busy={busy} onClose={() => setGone("")} onDelete={(to) => void remove(gone, to)} />}
    </>
  );
}
