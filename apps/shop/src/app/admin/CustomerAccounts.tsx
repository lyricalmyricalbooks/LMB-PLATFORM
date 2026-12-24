import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { ExternalLink } from "lucide-react";
import { accountChoices, type AccountChoice } from "../../shared/orderChanges";
import { returnSettings, type ReturnSettings } from "../../shared/returnRequests";
import { accountLinkShown, accountsEnabled } from "../features/site/customerAccounts";
import { studioHash } from "../lib/studioLocation";
import { adminApi } from "./api";
import { buildCustomers } from "./customerInsights";
import { getOrdersCached } from "./ordersCache";
import { Board, BoardTile } from "./riso/board";
import { ErrorState, LoadingState, PageActions, SaveBar, SecondaryButton, Toggle } from "./riso/components";
import { TileArt } from "./riso/tileArt";
import { useSettingsDirty } from "./settingsDirty";
import { friendlyError } from "./settingsLayout";
import "./customerAccounts.css";

// Settings › Customer accounts (#settings/accounts): whether customers can have an account, what they may do on an order
// without writing to the shop, and which parts their account shows. The website and the server read the same choices.

type Draft = { open: boolean; choices: Record<AccountChoice, boolean> };
type Row = [key: AccountChoice, name: string, note: string];

const ON_AN_ORDER: Row[] = [
  ["changeAddress", "Change the address", "Until you pack it"],
  ["addItems", "Add something", "Until it leaves, in the same parcel"],
  ["askCancel", "Ask to cancel", "You say yes or no"],
];
const IN_THE_ACCOUNT: Row[] = [
  ["savedProducts", "Saved products", "On every device they use"],
  ["giftCards", "Gift cards and points", "What they have left to spend"],
  ["askReview", "Ask for a review", "Once an order has arrived"],
  ["suggestions", "You might also like", "From what they bought"],
];

const returnsNote = (r: ReturnSettings) => (r.enabled ? `Open for ${r.windowDays} day${r.windowDays === 1 ? "" : "s"}` : "Returns are off");

/** Who bought from the website, and how many of them have an account. */
export function accountCount(buyers: { key: string }[], accounts: Set<string>) {
  const withOne = buyers.filter((b) => accounts.has(b.key)).length;
  return { withOne, of: buyers.length, notBoughtYet: accounts.size - withOne };
}

export function CustomerAccountsSettings() {
  const [saved, setSaved] = useState<Draft | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [linkShown, setLinkShown] = useState(true);
  const [returns, setReturns] = useState<ReturnSettings>(returnSettings(null));
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const load = () => {
    setFailed(false);
    adminApi.getSettings().then((settings: any) => {
      const now = { open: accountsEnabled(settings?.design), choices: accountChoices(settings?.accountChoices) };
      setSaved(now);
      setDraft(now);
      setLinkShown(accountLinkShown(settings?.design));
      setReturns(returnSettings(settings?.returns));
    }).catch(() => setFailed(true));
  };
  useEffect(load, []);
  const dirty = !!saved && JSON.stringify(saved) !== JSON.stringify(draft);
  useSettingsDirty("accounts", dirty);

  if (failed) return <ErrorState title="Customer accounts not loaded" description="Check your connection, then try again." onRetry={load} />;
  if (!draft || !saved) return <LoadingState label="Reading customer accounts…" />;

  const save = async () => {
    setBusy(true);
    try {
      await adminApi.saveCustomerAccounts({ choices: draft.choices, ...(draft.open !== saved.open ? { open: draft.open } : {}) });
      setSaved(draft);
      toast.success("Customer accounts saved");
    } catch (error) { toast.error(`${friendlyError(error, "save customer accounts")} Your changes are still here.`); }
    finally { setBusy(false); }
  };
  const set = (key: AccountChoice, on: boolean) => setDraft({ ...draft, choices: { ...draft.choices, [key]: on } });
  const rows = (list: Row[], off = false) => list.map(([key, name, note]) => (
    <li key={key}><span><strong>{name}</strong><small>{note}</small></span><Toggle label={name} checked={draft.choices[key]} disabled={busy || off} onChange={(on) => set(key, on)} /></li>
  ));

  return (
    <div className="ca">
      <PageActions>
        <SecondaryButton icon={<ExternalLink size={16} aria-hidden />} onClick={() => { window.location.hash = studioHash({ templateId: "accountPage" }); }}>See it as a customer</SecondaryButton>
      </PageActions>
      <Board label="Customer accounts at a glance" wide>
        <BoardTile title="Accounts" tone={draft.open ? "mint" : undefined} media={<TileArt name="people" />}>
          <p className="rp-btile-big" data-size="words">{draft.open ? "Open to customers" : "Closed"}</p>
          <p className="rp-btile-line">{draft.open ? "They sign in with an emailed code or with Google. Nobody has to sign in to buy." : "Nobody can sign in. Customers follow an order from the link in their email."}</p>
          {draft.open && !linkShown && <p className="rp-btile-line">Your website's header hides the Account link, so customers only find it at checkout. <a className="ca-link" href={studioHash({ templateId: "heroPage", leftTab: "sections" })}>Show it in the designer</a></p>}
          <div className="rp-btile-foot"><Toggle label="Customer accounts" checked={draft.open} disabled={busy} onChange={(open) => setDraft({ ...draft, open })} /></div>
        </BoardTile>
        <WhoTile />
      </Board>
      <div className="ca-pair">
        <section className="rp-listcard ca-card" aria-labelledby="ca-order">
          <h2 id="ca-order">On an order, customers can</h2>
          <ul>
            {rows(ON_AN_ORDER)}
            <li><span><strong>Ask to return</strong><small>{returnsNote(returns)}</small></span><a className="ca-link" href="#settings/shipping/returns">Returns</a></li>
          </ul>
        </section>
        <section className="rp-listcard ca-card" aria-labelledby="ca-show" data-off={!draft.open || undefined}>
          <h2 id="ca-show">In their account, show</h2>
          <ul>{rows(IN_THE_ACCOUNT, !draft.open)}</ul>
        </section>
      </div>
      <SaveBar dirty={dirty} saving={busy} onSave={() => void save()} onDiscard={() => setDraft(saved)} message="You have unsaved changes to customer accounts." />
    </div>
  );
}

/** How many of the people who bought online have an account. A failed read says so and never shows a wrong number. */
function WhoTile() {
  const [count, setCount] = useState<ReturnType<typeof accountCount> | null | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    Promise.all([getOrdersCached(), adminApi.getAccountEmails()])
      .then(([orders, accounts]) => { if (alive) setCount(accountCount(buildCustomers(orders), accounts)); }, () => { if (alive) setCount(null); });
    return () => { alive = false; };
  }, []);
  return (
    <BoardTile title="Customers with an account" tone="sky" phone>
      {count === undefined ? <p className="rp-btile-line" role="status">Counting…</p>
        : count === null ? <p className="rp-btile-line">The count couldn't be read just now.</p>
        : !count.of && !count.notBoughtYet ? <><p className="rp-btile-big" data-size="words">None yet</p><p className="rp-btile-line">The first one shows here once someone signs in.</p></>
        : <>
          <p className="rp-btile-big">{count.withOne} of {count.of}</p>
          <p className="rp-btile-line">{count.notBoughtYet ? `And ${count.notBoughtYet} more who ${count.notBoughtYet === 1 ? "hasn't" : "haven't"} bought yet.` : "Of everyone who bought from your website."}</p>
          {count.withOne > 0 && <div className="rp-btile-foot"><a className="ca-link" href="#customers?has=account">See them in Customers</a></div>}
        </>}
    </BoardTile>
  );
}
