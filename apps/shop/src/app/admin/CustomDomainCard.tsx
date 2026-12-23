// Settings › General › Web address (redrawn 23 December 2026, plan "Get your web address"): the address the shop opens at
// on one coloured tile, then either the two ways to get one of your own or a calm list of the others. Everything about
// finding, buying and connecting an address happens in the full-screen flow (WebAddressFlow.tsx).
// A shop without the platform's domain service shows `fallback` (the older "for your records" field) instead.
import { Globe, Search, Store } from "lucide-react";
import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { adminApi } from "./api";
import { copyText } from "./clipboard";
import { backFromSeller, BUY_DOMAIN_URL, describeEntry, domainActions, freeNameOf, RECHECK_MS, type DomainCheck, type DomainEntry, type DomainList } from "./customDomains";
import { ActionMenu, ErrorState, LoadingState, PrimaryButton, SecondaryButton, SectionCard, StatusBadge, TextField, useConfirm } from "./riso/components";
import { friendlyError } from "./settingsLayout";
import type { FlowStart } from "./WebAddressFlow";
import "./webAddress.css";

const WebAddressFlow = lazy(() => import("./WebAddressFlow").then((m) => ({ default: m.WebAddressFlow })));

/** `bare` drops the card around it, for a form kit section that already names it (Settings › General, v4). */
export function CustomDomainCard({ fallback, bare, settings }: { fallback: ReactNode; bare?: boolean; /** settings/website, for the picture of the shop. */ settings?: any }) {
  const [list, setList] = useState<DomainList | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [busy, setBusy] = useState<string | null>("list");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [renaming, setRenaming] = useState(false);
  const [nameDraft, setNameDraft] = useState("");
  const [flow, setFlow] = useState<FlowStart | null>(null);
  const [confirm, confirmNode] = useConfirm();

  const load = async (quiet = false) => {
    if (!quiet) { setBusy("list"); setError(null); }
    try {
      setList(await adminApi.customDomains("list"));
    } catch (err: any) {
      if (err?.code === "not_available") setUnavailable(true);
      else if (!quiet) setError(friendlyError(err, "load your web addresses"));
    } finally { if (!quiet) setBusy(null); }
  };
  useEffect(() => {
    void load();
    const name = backFromSeller();
    if (name) setFlow({ at: "address", name });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const domains = list?.domains ?? [];
  const main = list?.main || list?.own || "";
  const wanted = list?.wanted;

  // While an address isn't working yet the card looks again by itself, quietly, only while it is on screen and the flow
  // (which does its own looking) is closed.
  const latest = useRef({ domains, busy, flow });
  latest.current = { domains, busy, flow };
  const waiting = domains.some((d) => d.state !== "live");
  useEffect(() => {
    if (!waiting) return;
    const look = async () => {
      if (latest.current.busy || latest.current.flow || document.visibilityState === "hidden") return;
      let opened = "";
      for (const d of latest.current.domains) {
        if (d.state === "live") continue;
        try {
          const found = (await adminApi.customDomains("check", d.name)) as DomainCheck;
          if (found.state === "live" && !d.sendsTo) opened = d.name;
        } catch { /* the next look tries again */ }
      }
      await load(true);
      if (opened) setNotice(`${opened} now opens your shop.`);
    };
    void look();
    const timer = window.setInterval(() => void look(), RECHECK_MS);
    return () => window.clearInterval(timer);
  }, [waiting]); // eslint-disable-line react-hooks/exhaustive-deps

  /** One change to the list: asks, says how it went, and shows the service's own list. */
  const change = async (key: string, what: string, run: () => Promise<DomainList>, done: string) => {
    if (busy) return;
    setBusy(key); setError(null); setNotice(null);
    try { setList(await run()); setNotice(done); return true; }
    catch (err: any) { setError(err?.code && err?.message && err.code !== "google_error" ? err.message : friendlyError(err, what)); }
    finally { setBusy(null); }
  };
  const makeMain = async (name: string) => {
    if (busy || !(await confirm({
      title: `Make ${name} your main address?`,
      message: "Emails, links in them and Google will use this address from now on. Your other addresses keep working.",
      confirmLabel: "Make main",
    }))) return;
    await change(`main:${name}`, `make ${name} your main address`, () => adminApi.customDomains("makeMain", name), `${name} is now your main address. It can take a few minutes to show everywhere.`);
  };
  const remove = async (name: string) => {
    if (busy || !(await confirm({
      title: `Remove ${name}?`,
      message: "Your shop stops opening at this address, and links to it stop working. Your main address isn't affected. You can add it again later.",
      confirmLabel: "Remove address",
    }))) return;
    await change(`remove:${name}`, `remove ${name}`, () => adminApi.customDomains("remove", name), `${name} was removed from your shop.`);
  };
  // A new name for the free address (after a new shop name, say): the one before keeps opening the shop.
  const rename = async (current: string) => {
    const name = freeNameOf(nameDraft);
    if (!name) return;
    if (await change("rename", "change your free address", () => adminApi.customDomains("renameFree", name), `Setting up your new address. ${current} sends visitors to it once it works.`)) {
      setRenaming(false); setNameDraft("");
    }
  };

  if (unavailable) return <>{fallback}</>;
  if (!list) return (
    <CardOrNot bare={bare}>
      {busy === "list" ? <LoadingState label="Loading your web addresses…" /> : <ErrorState title="Couldn't load your web addresses" description={error || undefined} onRetry={() => void load()} />}
    </CardOrNot>
  );

  const free = domains.find((d) => d.free && !d.former);
  const mainEntry = domains.find((d) => d.name === main);
  const ownMain = !!mainEntry && !mainEntry.free;
  // www (or the one without) belongs to the address it sends visitors to, so it has no row of its own there.
  const partnerOf = (name: string) => domains.find((d) => d.sendsTo === name && !d.free);
  const rows = domains.filter((d) => d.name !== main && !(d.sendsTo && !d.free && domains.some((o) => o.name === d.sendsTo)));
  // The address the shop came with isn't in the list on an older shop: it is still there to go back to.
  if (list.own && list.own !== main && !domains.some((d) => d.name === list.own)) rows.push({ name: list.own, state: "live", free: true });
  const owned = domains.filter((d) => !d.free);
  const none = !owned.length && !wanted;
  const mainWww = mainEntry && partnerOf(mainEntry.name);

  return (
    <CardOrNot bare={bare}>
      <div className="rp-wa-settings">
        <div className="rp-wa-tile" data-own={ownMain || undefined} data-domain-main>
          <p>Your shop opens at</p>
          <strong>{main}</strong>
          <p>{ownMain ? mainWww?.state === "live" ? "Secure, with www too." : "Secure, and it's on your emails and links." : free && free.name === main && free.state !== "live" ? "Setting up. Ready within the hour." : "Free, and it always works."}</p>
          <div className="rp-wa-acts">
            <button type="button" className="rp-wa-pill" onClick={() => copyText(`https://${main}`, "Link")}>Copy link</button>
            {ownMain && <button type="button" className="rp-wa-pill" onClick={() => setFlow({ at: "address", name: main })}>Print the code</button>}
            {free?.name === main && !renaming && <button type="button" className="rp-wa-pill" disabled={!!busy} onClick={() => { setRenaming(true); setError(null); }}>Change name</button>}
            {mainWww && mainWww.state !== "live" && <button type="button" className="rp-wa-pill" onClick={() => setFlow({ at: "address", name: mainWww.name })}>Finish www</button>}
          </div>
        </div>
        {free && renaming && (
          <form className="rp-wa-rename" data-rename onSubmit={(e) => { e.preventDefault(); void rename(free.name); }}>
            <TextField label="New name for your free address" placeholder="your-shop" spellCheck={false} autoCapitalize="none" value={nameDraft}
              hint={freeNameOf(nameDraft) ? `${freeNameOf(nameDraft)}.${free.name.slice(free.name.indexOf(".") + 1)}` : "Letters, numbers and dashes."}
              onChange={(e) => setNameDraft(e.target.value)} />
            <div className="rp-card-actions">
              <PrimaryButton type="submit" size="sm" disabled={!freeNameOf(nameDraft) || !!busy} busy={busy === "rename"}>Use this name</PrimaryButton>
              <SecondaryButton size="sm" disabled={!!busy} onClick={() => { setRenaming(false); setNameDraft(""); }}>Cancel</SecondaryButton>
            </div>
          </form>
        )}
        {none && (
          <div className="rp-wa-two">
            <button type="button" onClick={() => setFlow({ at: "own" })}><span className="rp-wa-dot" data-tone="mint"><Globe size={21} aria-hidden /></span><b>I have my own</b><small>Keep it where you bought it. We connect it.</small></button>
            {list.finds
              ? <button type="button" onClick={() => setFlow({ at: "find" })}><span className="rp-wa-dot" data-tone="apricot"><Search size={21} aria-hidden /></span><b>I want a new one</b><small>See what's free and what it costs each year.</small></button>
              : <a href={BUY_DOMAIN_URL} target="_blank" rel="noopener noreferrer"><span className="rp-wa-dot" data-tone="apricot"><Search size={21} aria-hidden /></span><b>I want a new one</b><small>Buy it at GoDaddy, then connect it here.</small></a>}
          </div>
        )}
        {(rows.length > 0 && (!none || rows.some((d) => !d.free || d.former || d.name !== main)) || wanted || !none) && (
          <div className="rp-wa-card rp-wa-list">
            {wanted && (
              <div className="rp-wa-row" data-domain-wanted>
                <span className="rp-wa-dot" data-tone="lilac" aria-hidden="true"><Search size={20} /></span>
                <span className="rp-wa-row-words"><b>{wanted.name}</b><small>{wanted.bought ? "It's bought. Is it yours?" : "Waiting for you to buy it."}</small></span>
                <button type="button" className="rp-wa-pill" data-main onClick={() => setFlow({ at: "watch", name: wanted.name })}>{wanted.bought ? "Connect it" : "Carry on"}</button>
                <ActionMenu label={`More for ${wanted.name}`} actions={[{ label: "Stop watching", onSelect: () => void change("watch", "stop watching", () => adminApi.customDomains("stopWatching"), `We stopped watching for ${wanted.name}.`) }]} />
              </div>
            )}
            {rows.map((d) => <AddressRow key={d.name} entry={d} main={main} renaming={renaming}
              onOpen={() => setFlow({ at: "address", name: d.name })} onMain={() => void makeMain(d.name)} onRemove={() => void remove(d.name)} onRename={() => { setRenaming(true); setError(null); }} />)}
            {!none && owned.length < (list.max || 3) && (
              <div className="rp-wa-row">
                <span className="rp-wa-dot" data-tone="plain" aria-hidden="true"><Globe size={20} /></span>
                <span className="rp-wa-row-words"><b>{owned.length ? "Add another address" : "Add your own address"}</b><small>{owned.length ? "A second name that brings people here." : "One you bought already."}</small></span>
                <button type="button" className="rp-wa-pill" onClick={() => setFlow({ at: "own" })}>Add</button>
              </div>
            )}
          </div>
        )}
        {notice && <p role="status" className="rp-wa-said">{notice}</p>}
        {error && <p role="alert" className="rp-wa-error">{error}</p>}
      </div>
      {confirmNode}
      {flow && <Suspense fallback={null}><WebAddressFlow start={flow} settings={settings} finds={!!list.finds} main={main} mainIsOwn={ownMain} onClose={() => { setFlow(null); void load(true); }} onChanged={() => void load(true)} /></Suspense>}
    </CardOrNot>
  );
}

function AddressRow({ entry: d, main, renaming, onOpen, onMain, onRemove, onRename }: {
  entry: DomainEntry; main: string; renaming: boolean; onOpen: () => void; onMain: () => void; onRemove: () => void; onRename: () => void;
}) {
  const info = describeEntry(d, d.state);
  const can = domainActions(d, main);
  const live = d.state === "live";
  const note = d.free && !d.former ? live ? "Your free address. It always works." : info.text
    : live ? can.note || "It opens your shop too." : info.text;
  return (
    <div className="rp-wa-row" data-domain={d.name}>
      <span className="rp-wa-dot" data-tone={live ? "plain" : "apricot"} aria-hidden="true">{d.free ? <Store size={20} /> : <Globe size={20} />}</span>
      <span className="rp-wa-row-words"><b>{d.name}</b><small>{note}</small></span>
      {!live && (d.free ? <StatusBadge tone={info.tone}>{info.label}</StatusBadge>
        : <button type="button" className="rp-wa-pill" data-main={d.state !== "securing" || undefined} onClick={onOpen}>{d.state === "securing" ? "See how it's going" : "Finish"}</button>)}
      <ActionMenu label={`More for ${d.name}`} actions={[
        ...(live ? [{ label: "Copy link", onSelect: () => void copyText(`https://${d.name}`, "Link") }] : []),
        ...(can.canMakeMain ? [{ label: "Make main", onSelect: onMain }] : []),
        ...(d.free && !d.former && !renaming && d.name.split(".").length > 2 && !d.name.endsWith(".web.app") ? [{ label: "Change name", onSelect: onRename }] : []),
        ...(can.canRemove ? [{ label: "Remove", tone: "danger" as const, onSelect: onRemove }] : []),
      ]} />
    </div>
  );
}

function CardOrNot({ bare, children }: { bare?: boolean; children: ReactNode }) {
  if (bare) return <>{children}</>;
  return <SectionCard title="Your web address" description="Where people find your shop.">{children}</SectionCard>;
}
