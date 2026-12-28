// Settings › Apps (Beta; redesigned 23 December 2026, plan https://claude.ai/artifact/Ev4i75Dea476eShACJqgri). Three tabs:
//   App store   one suggestion, then every app as a card in its group (apps/StoreTab.tsx)
//   Connected   every app that's on and how it's doing, the ones that need the owner first (apps/ConnectedTab.tsx)
//   Activity    every change an app made or was refused, with the shop's reason (appRequests, read from this shop)
// and a page for each app (apps/AppPage.tsx) at #settings/apps/<app>. Words and pictures: apps/catalog.ts. How each app is
// doing: apps/states.ts. Payments, the web address and shipping rates aren't apps: they keep their own Settings pages.
import { useCallback, useEffect, useState, type ReactNode } from "react";
import toast from "react-hot-toast";
import { DataTable, EmptyState, PageBadge, SecondaryButton, StatusBadge, TabPanel, Tabs, useConfirm, type Column } from "./riso/components";
import { addAddress, appsApi, type ActivityRow, type AppConnection, type AppsApi } from "./appActivity";
import { adPixelsApi } from "./AdPixelsCard";
import { clarityApi, clarityUrls, cleanClarityId } from "./clarityAdmin";
import { PicName } from "./riso/board";
import { tawkApi } from "./tawkAdmin";
import { cleanTawkChat } from "../lib/tawkChat";
import { cleanAdId } from "../lib/adPixels";
import { shopProfile } from "../../lib/shopProfile";
import { adminApi } from "./api";
import { AppLogo, lookOf } from "./apps/AppBits";
import { CATALOG, appEntry, type AppEntry } from "./apps/catalog";
import { asListed, isConnected, readIds, useAppStates, type PublicIds, type QuickBooksStatus } from "./apps/states";
import { AD_APPS, AD_APP_IDS, type AdAppId } from "./apps/appIds";
import { StoreTab } from "./apps/StoreTab";
import { ConnectedTab } from "./apps/ConnectedTab";
import { AppPage, OtherAppPage, type AppActions } from "./apps/AppPage";
import { returnAddress, takeSignInReturn } from "./apps/signInReturn";
import "./apps.css";
import { shopMoment } from "./shopMoments";

/** The QuickBooks link, built into the store: its status (platform's bookkeeping link) and its steps. */
export type BuiltInQuickBooks = { status: () => Promise<QuickBooksStatus>; panel: ReactNode };
const shippoStatus = () => adminApi.shippoLink("status");
type Tab = "apps" | "connected" | "activity";

const ACTIVITY_COLUMNS: Column<ActivityRow>[] = [
  { key: "app", header: "App", lead: true, render: (r) => <PicName pic={<AppLogo look={activityLook(r.app)} size={36} />}>{r.app}</PicName> },
  { key: "what", header: "Change", render: (r) => (
    <span className="ap-change"><span>{r.what}</span>{r.reason && <span className="rp-hint">{r.reason}</span>}</span>
  ) },
  { key: "state", header: "Result", phone: "act", render: (r) => (
    r.state === "done" ? <StatusBadge tone="success">Done</StatusBadge>
      : r.state === "refused" ? <StatusBadge tone="danger">Refused</StatusBadge>
        : <StatusBadge tone="neutral">Waiting</StatusBadge>
  ) },
  { key: "when", header: "When", render: (r) => shopMoment(r.when) },
];

/** The app's own logo when it is one of ours, else its first letter. */
const activityLook = (name: string) => CATALOG.find((a) => a.name === name)?.look || lookOf({ name });

function Activity({ load }: { load: () => Promise<ActivityRow[]> }) {
  const [rows, setRows] = useState<ActivityRow[] | null | "failed">(null);
  const read = useCallback(() => { setRows(null); load().then(setRows, () => setRows("failed")); }, [load]);
  useEffect(read, [read]);
  if (rows === null) return <p className="rp-hint" role="status">Loading…</p>;
  if (rows === "failed") return <EmptyState inline title="Couldn't load this" action={<SecondaryButton size="sm" onClick={read}>Try again</SecondaryButton>} />;
  return (
    <DataTable caption="App activity" rowKey={(r) => r.id} rows={rows} columns={ACTIVITY_COLUMNS} stackOnPhone
      empty={<EmptyState inline title="No app activity yet" description="Changes your apps make show here." />} />
  );
}

/** The IDs that live in the shop's own settings, as apps/pasted.ts found them. */
const PUBLIC_ID: Record<keyof PublicIds, (v: string) => string> = { tawk: cleanTawkChat, clarity: cleanClarityId, ...(Object.fromEntries(AD_APP_IDS.map((id) => [id, cleanAdId[AD_APPS[id]]])) as Record<AdAppId, (v: string) => string>) };
const isPublicId = (id: string): id is keyof PublicIds => id in PUBLIC_ID;

/** A photo of one of the shop's newest products, for the suggestion; none is fine. */
function useProductPhoto(): string {
  const [photo, setPhoto] = useState("");
  useEffect(() => {
    let live = true;
    void Promise.resolve().then(() => adminApi.getBooks(6)).then((books: any[]) => {
      const url = books.map((b) => b?.photos?.[0]?.url || b?.photoUrl).find((u) => typeof u === "string" && u);
      if (live && url) setPhoto(url);
    }).catch(() => {});
    return () => { live = false; };
  }, []);
  return photo;
}

export function AppsSettings({ api = appsApi, shopId = shopProfile.shopId, quickbooks, open, onOpen, servicesOnly = false, onOpenSettingsTab, openSignIn = (url) => window.location.assign(url) }: {
  api?: Pick<AppsApi, "installed" | "store" | "connections" | "remove" | "activity" | "connect" | "signIn" | "finish" | "choose" | "test" | "disconnect" | "phrase">; shopId?: string; quickbooks?: BuiltInQuickBooks;
  /** The tab or app the address names (#settings/apps/<this>), and the page telling the address when it changes. */
  open?: string; onOpen?: (id: string) => void;
  servicesOnly?: boolean;
  onOpenSettingsTab?: (tab: string, anchor?: string) => void;
  openSignIn?: (url: string) => void;
}) {
  const [here, setHere] = useState(open || "apps");
  useEffect(() => setHere(open || "apps"), [open]);
  const go = (id: string) => {
    setHere(id);
    // Another maker's app has no address of its own.
    if (id === "apps" || id === "connected" || id === "activity" || appEntry(id)) onOpen?.(id);
    window.scrollTo?.({ top: 0 });
  };
  const { states, platform, ids, setIds, reloadPlatform, reloadShippo, others, checking } = useAppStates({ api, quickbooks: quickbooks?.status, shippo: shippoStatus, servicesOnly });
  const photo = useProductPhoto();
  const [confirm, confirmDialog] = useConfirm();

  // Back from a company's own sign-in: finish it with the one-use ticket. Read once, and taken off the address at once.
  const [arrived, setArrived] = useState<{ app: string; busy: boolean; problem: string }>({ app: "", busy: false, problem: "" });
  useEffect(() => {
    const back = takeSignInReturn();
    const app = appEntry(open);
    if (!back || !app) return;
    if (!back.ticket) { setArrived({ app: app.id, busy: false, problem: back.denied ? `Nothing was connected, because ${app.name} was told no. Try again when you're ready.` : `${app.name} didn't finish the sign-in. Try again.` }); return; }
    setArrived({ app: app.id, busy: true, problem: "" });
    api.finish(app.id, back.ticket)
      .then(async (now) => { toast.success(now?.state === "choose" ? `${app.name} is connected. One more step.` : `${app.name} is connected`); await reloadPlatform(); setArrived({ app: "", busy: false, problem: "" }); })
      .catch((e) => setArrived({ app: app.id, busy: false, problem: e?.message || `${app.name} didn't finish the sign-in. Try again.` }));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const off = async (name: string, job: () => Promise<unknown>) => {
    if (!await confirm({ title: `Disconnect ${name}?`, message: "It stops at once. You can connect it again any time.", confirmLabel: "Disconnect" })) return;
    await job();
    toast.success(`${name} is disconnected`);
  };

  const saveId = async (id: keyof PublicIds, value: string) => {
    const now: PublicIds = ids ?? await readIds();
    const next = { ...now, [id]: value };
    if (id === "clarity") await clarityApi.save(value);
    else if (id === "tawk") await tawkApi.save(value);
    else await adPixelsApi.save(AD_APPS[id], value);
    setIds(next);
  };

  const actionsOf = (entry: AppEntry): AppActions => {
    const state = states[entry.id];
    if (isPublicId(entry.id)) {
      const id = entry.id;
      return {
        connect: async (values) => {
          const value = PUBLIC_ID[id](Object.values(values)[0] ?? "");
          if (!value) throw new Error("That isn't what this app needs. Copy it again.");
          await saveId(id, value);
          toast.success(`${entry.name} is connected`);
        },
        disconnect: () => off(entry.name, () => saveId(id, "")),
        ...(id === "tawk" && ids?.tawk ? { open: { label: "Open tawk.to", outside: true, onClick: () => window.open("https://dashboard.tawk.to/", "_blank", "noopener") } } : {}),
        ...(id === "clarity" && ids?.clarity ? { open: { label: "Open Clarity", outside: true, onClick: () => window.open(clarityUrls(ids.clarity).dashboard, "_blank", "noopener") } } : {}),
      };
    }
    if (entry.id === "google") {
      return { open: { label: isConnected(state) ? "Open Google settings" : "Continue with Google", onClick: () => onOpenSettingsTab?.("google") } };
    }
    if (entry.id === "googlesheets") {
      // With Google's Drive part on, the sheet has its own page; until then that part is switched on in Google settings.
      const ready = isConnected(state) && state?.status !== "fix";
      return { open: { label: ready ? "Open your sheet" : "Open Google settings", onClick: () => { if (ready) window.location.hash = "#stockroom/sheets"; else onOpenSettingsTab?.("google"); } } };
    }
    if (entry.id === "shippo") {
      return {
        connect: async (values) => {
          const now = await adminApi.shippoLink("paste", { token: values.token });
          toast.success(now.practice ? "Shippo is connected for practice" : "Shippo is connected");
          await reloadShippo();
        },
        // Shippo's own sign-in finishes on the Carrier page (shipping/ShippoConnectCard.tsx).
        ...(state?.connection?.signIn ? { signIn: async () => {
          const { url } = await adminApi.shippoLink("connect", { returnUrl: `${window.location.origin}${window.location.pathname}#settings/shipping/carrier` });
          if (url) openSignIn(url);
        } } : {}),
        ...(isConnected(state) ? { open: { label: "Prices at checkout", onClick: () => { window.location.hash = "#settings/shipping/carrier"; } } } : {}),
        disconnect: () => off(entry.name, async () => { await adminApi.shippoLink("disconnect"); await reloadShippo(); }),
      };
    }
    if (entry.connect === "page") {
      const app = state?.storeApp;
      const installed = state?.installed;
      return {
        ...(app ? { open: { label: installed ? `Open ${entry.name} settings` : `Connect ${entry.name}`, outside: true, onClick: () => window.open(addAddress(app, shopId), "_blank", "noopener") } } : {}),
        ...(installed ? { disconnect: () => off(entry.name, async () => { await api.remove(installed.appId); reloadPlatform(); }) } : {}),
      };
    }
    if (entry.connect === "paste") {
      const id = entry.id;
      const connected = async (now: AppConnection) => {
        toast.success(now?.state === "choose" ? `${entry.name} is connected. One more step.` : `${entry.name} is connected`);
        await reloadPlatform();
      };
      return {
        connect: async (values) => { await connected(await api.connect(id, values)); },
        ...(state?.connection?.signIn ? { signIn: async () => { openSignIn(await api.signIn(id, returnAddress(id))); } } : {}),
        ...(entry.choose ? { choose: async (choice) => { await api.choose(id, choice); toast.success("Saved"); await reloadPlatform(); } } : {}),
        ...(entry.test ? { test: () => api.test(id) } : {}),
        ...(id === "anyapp" ? { phrase: () => api.phrase(id) } : {}),
        disconnect: () => off(entry.name, async () => { await api.disconnect(id); await reloadPlatform(); }),
      };
    }
    return {};
  };

  const found = appEntry(here);
  const entry = found && asListed(found, states[found.id]);
  if (entry) {
    // A link to an app this shop isn't offered opens the store, never a half-empty page.
    if (states[entry.id] || (entry.id === "quickbooks" && quickbooks)) {
      const panel = entry.id === "quickbooks" && states.quickbooks && states.quickbooks.status !== "soon" && states.quickbooks.status !== "checking" ? quickbooks?.panel : undefined;
      return (
        <div className="ap">
          <PageBadge beta />
          <AppPage key={entry.id} entry={entry} state={states[entry.id]} actions={actionsOf(entry)} arrived={arrived.app === entry.id ? arrived : undefined} onArrivedSeen={() => setArrived({ app: "", busy: false, problem: "" })} below={panel} onBack={() => go("apps")} />
          {confirmDialog}
        </div>
      );
    }
    if (checking) return <div className="ap"><PageBadge beta /><p className="rp-hint" role="status">Loading…</p></div>;
  }
  const store = others.store.find((a) => a.appId === here);
  const installed = others.installed.find((a) => a.appId === here);
  if (store || installed) {
    return (
      <div className="ap">
        <PageBadge beta />
        <OtherAppPage app={store ?? installed!} installed={Boolean(installed)} addAddress={store && addAddress(store, shopId)} onBack={() => go("apps")}
          onRemove={async () => { await off((store ?? installed!).name, async () => { await api.remove(here); reloadPlatform(); }); }} />
        {confirmDialog}
      </div>
    );
  }

  const tab: Tab = here === "connected" || here === "activity" ? here : "apps";
  const count = Object.values(states).filter(isConnected).length + others.installed.length;
  const failed = platform.state === "failed" && !platform.off;
  return (
    <div className="ap">
      <PageBadge beta />
      <Tabs variant="page" label="Apps" value={tab} onChange={(t: Tab) => go(t)}
        tabs={[{ id: "apps", label: "App store" }, { id: "connected", label: "Connected", ...(count ? { count } : {}) }, { id: "activity", label: "Activity" }]} />
      {failed && tab !== "activity" && (
        <p className="ap-notice" role="alert">We couldn't check some of your apps just now. <button type="button" className="rp-link" onClick={reloadPlatform}>Try again</button></p>
      )}
      <TabPanel tabId="apps" active={tab === "apps"}>
        <StoreTab states={states} others={others.store} installedIds={new Set(others.installed.map((a) => a.appId))} photo={photo} onOpen={go} onConnected={() => go("connected")} />
      </TabPanel>
      <TabPanel tabId="connected" active={tab === "connected"}>
        <ConnectedTab states={states} others={others.installed} checking={checking} onOpen={go} onStore={() => go("apps")} />
      </TabPanel>
      <TabPanel tabId="activity" active={tab === "activity"}>{tab === "activity" && <Activity load={api.activity} />}</TabPanel>
      {confirmDialog}
    </div>
  );
}
