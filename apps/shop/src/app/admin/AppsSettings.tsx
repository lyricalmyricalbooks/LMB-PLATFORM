// Settings › Apps (Beta; redesigned 23 December 2026, plan https://claude.ai/artifact/Ev4i75Dea476eShACJqgri). Three tabs:
//   App store   one suggestion, then every app as a card in its group (apps/StoreTab.tsx)
//   Connected   every app that's on and how it's doing, the ones that need the owner first (apps/ConnectedTab.tsx)
//   Activity    every change an app made or was refused, with the shop's reason (appRequests, read from this shop)
// and a page for each app (apps/AppPage.tsx) at #settings/apps/<app>. Words and pictures: apps/catalog.ts. How each app is
// doing: apps/states.ts. Payments, the web address and shipping rates aren't apps: they keep their own Settings pages.
import { useCallback, useEffect, useState, type ReactNode } from "react";
import toast from "react-hot-toast";
import { DataTable, EmptyState, PageBadge, SecondaryButton, StatusBadge, TabPanel, Tabs, useConfirm, type Column } from "./riso/components";
import { addAddress, appsApi, type ActivityRow, type AppsApi } from "./appActivity";
import { adPixelsApi } from "./AdPixelsCard";
import { clarityApi, clarityUrls, cleanClarityId } from "./clarityAdmin";
import { tawkApi } from "./tawkAdmin";
import { cleanTawkChat } from "../lib/tawkChat";
import { cleanMetaPixelId, cleanPinterestTagId, cleanTiktokPixelId } from "../lib/adPixels";
import { shopProfile } from "../../lib/shopProfile";
import { adminApi } from "./api";
import { appEntry, type AppEntry } from "./apps/catalog";
import { isConnected, readIds, useAppStates, type PublicIds, type QuickBooksStatus } from "./apps/states";
import { StoreTab } from "./apps/StoreTab";
import { ConnectedTab } from "./apps/ConnectedTab";
import { AppPage, OtherAppPage, type AppActions } from "./apps/AppPage";
import "./apps.css";

/** The QuickBooks link, built into the store: its status (platform's bookkeeping link) and its steps. */
export type BuiltInQuickBooks = { status: () => Promise<QuickBooksStatus>; panel: ReactNode };
type Tab = "apps" | "connected" | "activity";

const when = (iso: string) => {
  const t = Date.parse(iso);
  return Number.isFinite(t) ? new Date(t).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "";
};
const ACTIVITY_COLUMNS: Column<ActivityRow>[] = [
  { key: "app", header: "App", lead: true, render: (r) => r.app },
  { key: "what", header: "Change", render: (r) => (
    <span className="ap-change"><span>{r.what}</span>{r.reason && <span className="rp-hint">{r.reason}</span>}</span>
  ) },
  { key: "state", header: "Result", render: (r) => (
    r.state === "done" ? <StatusBadge tone="success">Done</StatusBadge>
      : r.state === "refused" ? <StatusBadge tone="danger">Refused</StatusBadge>
        : <StatusBadge tone="neutral">Waiting</StatusBadge>
  ) },
  { key: "when", header: "When", render: (r) => when(r.when) },
];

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

/** The IDs that live in the shop's own settings: how each is checked, and what to say when it isn't one. */
const PUBLIC_ID: Record<keyof PublicIds, { clean: (v: string) => string; wrong: string }> = {
  tawk: { clean: cleanTawkChat, wrong: "That isn't a direct chat link. It starts with https://tawk.to/chat/." },
  clarity: { clean: cleanClarityId, wrong: "That isn't a Clarity project ID. It's about 10 letters and digits." },
  facebook: { clean: cleanMetaPixelId, wrong: "That isn't a pixel ID. It's a long number, as Meta shows it." },
  pinterest: { clean: cleanPinterestTagId, wrong: "That isn't a tag ID. It's a long number, as Pinterest shows it." },
  tiktok: { clean: cleanTiktokPixelId, wrong: "That isn't a pixel ID. It's capital letters and numbers, as TikTok shows it." },
};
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

export function AppsSettings({ api = appsApi, shopId = shopProfile.shopId, quickbooks, open, onOpen, servicesOnly = false, onOpenSettingsTab }: {
  api?: Pick<AppsApi, "installed" | "store" | "connections" | "remove" | "activity" | "connect" | "choose" | "test" | "disconnect" | "phrase">; shopId?: string; quickbooks?: BuiltInQuickBooks;
  /** The tab or app the address names (#settings/apps/<this>), and the page telling the address when it changes. */
  open?: string; onOpen?: (id: string) => void;
  servicesOnly?: boolean;
  onOpenSettingsTab?: (tab: string, anchor?: string) => void;
}) {
  const [here, setHere] = useState(open || "apps");
  useEffect(() => setHere(open || "apps"), [open]);
  const go = (id: string) => {
    setHere(id);
    // Another maker's app has no address of its own.
    if (id === "apps" || id === "connected" || id === "activity" || appEntry(id)) onOpen?.(id);
    window.scrollTo?.({ top: 0 });
  };
  const { states, platform, ids, setIds, reloadPlatform, others, checking } = useAppStates({ api, quickbooks: quickbooks?.status, servicesOnly });
  const photo = useProductPhoto();
  const [confirm, confirmDialog] = useConfirm();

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
    else await adPixelsApi.save({ meta: next.facebook, pinterest: next.pinterest, tiktok: next.tiktok });
    setIds(next);
  };

  const actionsOf = (entry: AppEntry): AppActions => {
    const state = states[entry.id];
    if (isPublicId(entry.id)) {
      const id = entry.id;
      return {
        connect: async (values) => {
          const value = PUBLIC_ID[id].clean(Object.values(values)[0] ?? "");
          if (!value) throw new Error(PUBLIC_ID[id].wrong);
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
      return {
        connect: async (values) => {
          const now = await api.connect(id, values);
          toast.success(now?.state === "choose" ? `${entry.name} is connected. One more step.` : `${entry.name} is connected`);
          await reloadPlatform();
        },
        ...(entry.choose ? { choose: async (choice) => { await api.choose(id, choice); toast.success("Saved"); await reloadPlatform(); } } : {}),
        ...(entry.test ? { test: () => api.test(id) } : {}),
        ...(id === "anyapp" ? { phrase: () => api.phrase(id) } : {}),
        disconnect: () => off(entry.name, async () => { await api.disconnect(id); await reloadPlatform(); }),
      };
    }
    return {};
  };

  const entry = appEntry(here);
  if (entry) {
    // A link to an app this shop isn't offered opens the store, never a half-empty page.
    if (states[entry.id] || (entry.id === "quickbooks" && quickbooks)) {
      const panel = entry.id === "quickbooks" && states.quickbooks && states.quickbooks.status !== "soon" && states.quickbooks.status !== "checking" ? quickbooks?.panel : undefined;
      return (
        <div className="ap">
          <PageBadge beta />
          <AppPage key={entry.id} entry={entry} state={states[entry.id]} actions={actionsOf(entry)} below={panel} onBack={() => go("apps")} />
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
