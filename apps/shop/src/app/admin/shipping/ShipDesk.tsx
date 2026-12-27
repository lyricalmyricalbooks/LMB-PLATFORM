// Settings › Shipping's Overview and Profiles (control room switch `newshipping`; design approved 27 December 2026): which
// page is open, the profiles still being worked on, and every save. The pages only draw (ShipOverview, ShipProfiles,
// ShipProfilePage); prices and rules are in shipWork.ts. Shops without the switch keep ShippingOverview and
// ProfilesWorkspace.
import { useEffect, useMemo, useState } from "react";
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
import { ShipOverview } from "./ShipOverview";
import { ShipProfilePage } from "./ShipProfilePage";
import { ShipProfiles, ShipStart } from "./ShipProfiles";
import { GENERAL } from "./profilesWorkspace";
import { keepDrafts, readDrafts } from "./shipDrafts";
import { copyDraft, editDraft, goodsOf, isRest, isWork, lostGoods, many, nameOf, readyProfile, restZone, startProfile, usualOf, type Draft, type Trouble } from "./shipWork";
import "./ship.css";

type Page = { at: "start" } | { at: "profile"; id: string; focus?: string } | null;
const toTop = () => { const el = document.querySelector("main"); el?.scrollIntoView?.({ block: "start" }); };

export function ShipDesk({ view, home: pressed, profiles, books, settings, live, carrierNote, refreshProfiles, reloadBooks, onView, onAddress }: {
  view: "overview" | "profiles"; /** Goes up each time a tab is pressed: an open profile closes. */ home: number; profiles: any[]; books: any[]; settings: any;
  live: string[]; carrierNote?: ShippingIssue; refreshProfiles: () => Promise<any> | void; reloadBooks: () => Promise<any> | void;
  onView: (view: "overview" | "profiles" | "carrier" | "local" | "returns") => void; onAddress: () => void;
}) {
  const w = useShopWords(), sells = useShopSells();
  const [page, setPage] = useState<Page>(null), [drafts, setAll] = useState<Record<string, Draft>>(readDrafts), [kept, setKept] = useState(true);
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [hit, setHit] = useState(""), [gone, setGone] = useState("");
  const goods = useMemo(() => goodsOf(books, profiles), [books, profiles]);
  const home = useMemo(() => { const at = settings?.location, cc = findCountry(at?.country)?.code || SHOP_COUNTRY; return regionCode(cc, at?.state) || cc; }, [settings?.location]);
  const sentFrom = shipFromLine(settings?.location) ? [settings.location.street, settings.location.city, settings.location.state].map((x: any) => String(x || "").trim()).filter(Boolean).join(", ") : "";
  const names = [...profiles.map(nameOf), ...Object.values(drafts).map((d) => String(d.p.name || ""))];

  const setDrafts = (fn: (all: Record<string, Draft>) => Record<string, Draft>) => setAll((was) => fn(was));
  const work = Object.fromEntries(Object.entries(drafts).filter(([, d]) => isWork(d)));
  useEffect(() => { setKept(keepDrafts(work)); }, [drafts]);
  // Someone may have deleted a profile this device still has changes for.
  useEffect(() => { if (profiles.length) setDrafts((all) => { const on = Object.entries(all).filter(([id, d]) => d.isNew || profiles.some((p) => p.id === id)); return on.length === Object.keys(all).length ? all : Object.fromEntries(on); }); }, [profiles]);
  useSettingsDirty("shipping-profiles", !kept && Object.keys(work).length > 0);
  useEffect(() => { if (pressed) leave(); }, [pressed]);
  useEffect(() => { if (view === "overview") setPage(null); }, [view]);

  const drop = (id: string) => setDrafts(({ [id]: _gone, ...rest }) => rest);
  /** Closes the page. Work that isn't finished stays; a profile that was only looked at leaves nothing behind. */
  function leave() {
    if (page?.at === "profile") { const d = drafts[page.id]; if (d && !isWork(d)) drop(page.id); }
    setPage(null); setError("");
  }
  const show = (next: Page) => { setPage(next); setError(""); setHit(""); if (view !== "profiles") onView("profiles"); toTop(); };
  function open(id: string, change?: (d: Draft) => Draft, focus?: string) {
    leave();
    const saved = profiles.find((p) => p.id === id), d = work[id] || (saved && editDraft(saved, goods));
    if (!d) return;
    setDrafts((all) => ({ ...all, [id]: change ? change(d) : d }));
    show({ at: "profile", id, focus });
  }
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
    const usual = usualOf(profiles), ready = readyProfile(d.p), { id: _temp, ...fields } = ready;
    let to = d.isNew ? d.made || "" : id, wrote = false;
    try {
      if (d.isNew && !to) {
        // Checkout falls back to `general-profile`, or to whichever profile comes first. Before there is a second one, the
        // shop's usual prices take that id, so the new one can never become everybody's.
        if (usual && usual.id !== GENERAL) {
          await adminApi.saveUsualShippingProfile(usual, usual.id);
          wrote = true;
          setDrafts(({ [usual.id]: own, ...rest }) => (own ? { ...rest, [GENERAL]: { ...own, p: { ...own.p, id: GENERAL }, was: own.was.replace(JSON.stringify(usual.id), JSON.stringify(GENERAL)) } } : { ...rest }));
        }
        to = (usual ? await adminApi.createShippingProfile(fields) : await adminApi.saveUsualShippingProfile(fields)).id;
        wrote = true;
        // It exists from here on: if a later step fails, Save again carries on with it and never makes a second one.
        setDrafts((all) => (all[id] ? { ...all, [id]: { ...all[id], made: to } } : all));
      } else await adminApi.updateShippingProfile(to, ready);
      if (usual && to !== usual.id) {
        const before = goods.filter((g) => g.on === d.p.id).map((g) => g.id), add = d.picks.filter((x) => !before.includes(x)), removed = before.filter((x) => !d.picks.includes(x));
        if (add.length || removed.length) await adminApi.assignProductsToShippingProfile(to, add, removed);
      }
    } catch (err) {
      setBusy(false);
      setError(`${friendlyError(err, "save this profile")} Your changes are still here.`);
      if (wrote) void reload(); // part of it is saved: show the shop as it is now
      return;
    }
    await reload();
    setBusy(false); drop(id); setPage(null); setHit(to); toTop();
    toast.success(d.isNew && usual && !d.picks.length ? w(`${ready.name} is saved. Add books to it when you're ready.`) : `${ready.name} is saved. Customers see it now.`);
  }
  async function remove(id: string, to: string) {
    const p = profiles.find((x) => x.id === id), mine = goods.filter((g) => g.on === id).map((g) => g.id), dest = profiles.find((x) => x.id === to);
    const ok = await quick("delete this profile", async () => { if (mine.length && dest) await adminApi.assignProductsToShippingProfile(to, mine); await adminApi.deleteShippingProfile(id); },
      w(`${nameOf(p)} is deleted.${mine.length ? ` ${many(mine.length, "book")} moved to ${nameOf(dest)}.` : ""}`));
    if (ok) { setGone(""); drop(id); setPage(null); if (view !== "profiles") onView("profiles"); }
  }
  function fix(t: Trouble) {
    if (t.fix === "new") return start("other");
    if (t.fix === "lost") { const usual = usualOf(profiles); return void quick("move them", () => adminApi.assignProductsToShippingProfile(usual.id, lostGoods(goods, profiles).map((g) => g.id)), "They're on your usual prices."); }
    if (!t.id) return;
    if (t.fix === "on") return open(t.id, (d) => ({ ...d, touched: true, p: { ...d.p, zones: d.p.zones.map((z: any) => (z.id === t.zone ? { ...z, rates: z.rates.map((r: any) => ({ ...r, enabled: true })) } : z)) } }), `shn-${t.zone}-row`);
    if (t.fix === "rest") {
      const saved = profiles.find((p) => p.id === t.id), now = work[t.id] || editDraft(saved, goods), z = restZone(now, profiles);
      return open(t.id, (d) => (d.p.zones.some(isRest) ? d : { ...d, touched: true, p: { ...d.p, zones: [...d.p.zones, z] } }), `shn-${z.id}-base`);
    }
    open(t.id, undefined, t.fix === "price" ? `shn-${t.zone}-base` : t.fix === "place" ? "shn-addplace" : undefined);
  }

  const draft = page?.at === "profile" ? drafts[page.id] : undefined, going = profiles.find((p) => p.id === gone);
  return (
    <>
      {view === "overview" ? (
        <ShipOverview profiles={profiles} goods={goods} home={home} sentFrom={sentFrom} settings={settings} live={live} carrierNote={carrierNote} busy={busy} onAddress={onAddress} onTab={onView} onOpen={(id) => open(id)} onFix={fix}
          onLeave={(t) => { const p = profiles.find((x) => x.id === t.id); if (p) void quick("keep that", () => adminApi.updateShippingProfile(p.id, { ...p, onlyThese: true }), `${nameOf(p)} stays as it is. You won't be asked again.`); }}
          onLooked={() => { const p = profiles[0]; void quick("keep that", () => adminApi.updateShippingProfile(p.id, { ...p, looked: true })); }} />
      ) : page?.at === "start" ? (
        <ShipStart profiles={profiles} goods={goods} onReason={start} onCopy={copy} onBack={leave} />
      ) : draft && page?.at === "profile" ? (
        <ShipProfilePage key={page.id} draft={draft} profiles={profiles} goods={goods} home={home} sentFrom={sentFrom} live={live} focus={page.focus} saving={busy} error={error}
          onChange={(fn) => { setError(""); setDrafts((all) => (all[page.id] ? { ...all, [page.id]: fn(all[page.id]) } : all)); }} onSave={() => void save(page.id)}
          onLater={() => { setDrafts((all) => ({ ...all, [page.id]: { ...all[page.id], touched: true } })); setPage(null); setError(""); toTop(); toast.success("It's kept here until you finish it."); }}
          onUndo={() => { const saved = profiles.find((p) => p.id === page.id); if (saved) { setDrafts((all) => ({ ...all, [page.id]: editDraft(saved, goods) })); setError(""); toast.success("Your changes are undone."); } }}
          onBack={() => { const stays = isWork(draft); leave(); toTop(); if (stays) toast.success("Your changes are kept here until you save them."); }}
          onCopy={() => copy(page.id)} onDelete={() => setGone(page.id)} onAddress={onAddress} />
      ) : (
        <ShipProfiles profiles={profiles} goods={goods} drafts={work} hit={hit} onNew={() => (profiles.length ? show({ at: "start" }) : start("other"))} onOpen={(id) => open(id)} onCarryOn={(id) => open(id)} onReason={start} onCopy={copy} onDelete={setGone}
          onToss={(id) => { drop(id); toast.success("It's gone. Nothing changed for customers."); }} />
      )}
      {going && <ShipDelete profile={going} profiles={profiles} goods={goods} home={home} busy={busy} onClose={() => setGone("")} onDelete={(to) => void remove(gone, to)} />}
    </>
  );
}
