// Marketing › Bring people back: a hello after someone's first order, and one "we've missed you" after a while without
// one. Each is off until the owner turns it on here or in Settings › Emails, where the words are changed. The server
// decides who gets them and never writes to anyone twice (functions/bringBack.js).
import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { auth } from "../../lib/firebase";
import { emailDefaultsFor, withShopEmailWords } from "../../shared/shopSells";
import { displayPrice } from "../features/site/displayPrice";
import { pressName } from "../features/site/shopIdentity";
import { adminApi } from "./api";
import { WaitPick, type BringBackTimes } from "./BringBackWait";
import { compilePreviewHtml, DEFAULT_SETTINGS, PreviewFrame, type NotificationSettings } from "./customerEmail";
import { HELLO_WAITS, MISSED_WAITS, openEmailNext, pickLabel } from "./emailMoments";
import { previewProducts, type PreviewProduct } from "./emailPreviewData";
import { emailSenderData } from "./emailSenderApi";
import { MONEY_SIGN } from "./moneySign";
import { plainError } from "./plainError";
import { ErrorState, LoadingState, PageActions, PrimaryButton, SecondaryButton, useConfirm } from "./riso/components";
import { useSettingsDirty } from "./settingsDirty";
import { useShopSells } from "./shopWords";
import "./emailSender.css";
import "./bringBack.css";

type Id = "first_hello" | "missed_you";
type Choice = { enabled: boolean } & BringBackTimes;
type Choices = Record<Id, Choice>;
export type BringBackFigures = { hello: { sent: number; back: number }; missed: { sent: number; back: number; people: number | null } };

const PAGE = { label: "Bring people back", hash: "bring-people-back" };
const choicesOf = (saved: any): Choices => ({
  first_hello: { enabled: saved?.first_hello?.enabled === true, delayDays: HELLO_WAITS.find((o) => o.value === saved?.first_hello?.delayDays)?.value ?? 2 },
  missed_you: { enabled: saved?.missed_you?.enabled === true, afterDays: MISSED_WAITS.find((o) => o.value === saved?.missed_you?.afterDays)?.value ?? 90 },
});

/** What one email has done so far, in a few words. */
export function figureLine(id: Id, figures: BringBackFigures | null, on: boolean): string {
  if (!figures) return "";
  const { sent, back } = id === "first_hello" ? figures.hello : figures.missed;
  if (sent) return `${sent} sent, ${back} bought again`;
  const people = id === "missed_you" ? figures.missed.people : null;
  if (people) return `${on ? "Goes" : "Would go"} to ${people} ${people === 1 ? "person" : "people"} this month`;
  return on ? "None sent yet" : "";
}

export function BringBack({ settings }: { settings: any }) {
  const [saved, setSaved] = useState<any>(null);
  const [failed, setFailed] = useState(false);
  const [draft, setDraft] = useState<Choices | null>(null);
  const [figures, setFigures] = useState<BringBackFigures | null>(null);
  const [products, setProducts] = useState<PreviewProduct[]>([]);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState<Id | "">("");
  const [confirm, confirmNode] = useConfirm();
  const sells = useShopSells();
  const alive = useRef(true);

  const load = () => {
    setFailed(false);
    adminApi.getNotificationSettings().then((found) => {
      if (!alive.current) return;
      setSaved(found); setDraft(choicesOf(found));
    }, () => { if (alive.current) setFailed(true); });
  };
  useEffect(() => {
    alive.current = true;
    load();
    adminApi.getBringBackFigures().then((f) => { if (alive.current && f?.hello && f?.missed) setFigures(f); }, () => { /* the figures stay hidden */ });
    adminApi.getBooks(20).then((books: any[]) => { if (alive.current) setProducts(previewProducts(books, (b) => `${MONEY_SIGN}${(Number(displayPrice(b)) || 0).toFixed(2)}`)); }, () => { /* the sample stays */ });
    return () => { alive.current = false; };
  }, []);

  const dirty = !!draft && JSON.stringify(draft) !== JSON.stringify(choicesOf(saved));
  useSettingsDirty("bringBack", dirty);
  if (failed) return <ErrorState title="This page couldn't be loaded" description="Nothing has been changed. Check your connection, then try again." onRetry={load} />;
  if (!draft) return <LoadingState label="Loading…" />;

  const save = async () => {
    setSaving(true);
    try {
      await adminApi.setBringBack(draft);
      setSaved((prev: any) => ({ ...prev, first_hello: { ...prev?.first_hello, ...draft.first_hello }, missed_you: { ...prev?.missed_you, ...draft.missed_you } }));
      toast.success("Saved");
    } catch (err) {
      toast.error(plainError(err, "That didn't save. Your choices are still on screen"));
    } finally {
      setSaving(false);
    }
  };
  const changeWords = async (id: Id) => {
    if (dirty && !(await confirm({ title: "Leave without saving?", message: "Your changes on this page haven't been saved. Leaving discards them.", confirmLabel: "Leave without saving" }))) return;
    openEmailNext(id, PAGE);
    window.location.hash = "settings/notifications";
  };
  const french = settings?.design?.language === "fr";
  const sendTest = async (id: Id) => {
    const email = auth.currentUser?.email || "";
    if (!email) { toast.error("Sign in again to send yourself a test."); return; }
    setTesting(id);
    try {
      await emailSenderData.call({ templateId: id, email, language: french ? "fr" : "en" });
      toast.success(`Sent to ${email}`);
    } catch (err) {
      toast.error(plainError(err, "The test email wasn't sent"));
    } finally {
      setTesting("");
    }
  };

  const defaults = emailDefaultsFor(sells, DEFAULT_SETTINGS);
  const data = withShopEmailWords(sells, {
    ...defaults, ...saved, brand: { ...DEFAULT_SETTINGS.brand, ...saved?.brand },
    first_hello: { ...defaults.first_hello, ...saved?.first_hello }, missed_you: { ...defaults.missed_you, ...saved?.missed_you },
  } as NotificationSettings, DEFAULT_SETTINGS);
  const shopName = String(settings?.communications?.fromName || "").trim() || pressName(settings);
  const hasAddress = ["street", "city", "state", "zip", "country"].some((k) => String(settings?.location?.[k] || "").trim());
  const helloWait = pickLabel(HELLO_WAITS, draft.first_hello.delayDays, 2);
  const missedWait = pickLabel(MISSED_WAITS, draft.missed_you.afterDays, 90);
  const anyOn = draft.first_hello.enabled || draft.missed_you.enabled;

  const card = (id: Id, title: string, line: React.ReactNode) => {
    const on = draft[id].enabled;
    const figure = figureLine(id, figures, choicesOf(saved)[id].enabled);
    return (
      <li className="bb-card" aria-labelledby={`bb-${id}`} data-off={on ? undefined : ""}>
        <div className="bb-card-head">
          <div><h2 id={`bb-${id}`}>{title}</h2><p>{line}</p></div>
          <button type="button" role="switch" className="es-switch" aria-checked={on} aria-label={`Send “${title}”`} onClick={() => setDraft({ ...draft, [id]: { ...draft[id], enabled: !on } })} />
        </div>
        <div className="bb-mail"><PreviewFrame html={compilePreviewHtml(id, data, null, shopName, defaults, french ? "fr" : "en", products.length ? products : undefined)} title={`Preview of “${title}”`} /></div>
        <div className="bb-card-foot">
          <SecondaryButton onClick={() => { void changeWords(id); }}>Change the words</SecondaryButton>
          <SecondaryButton onClick={() => { void sendTest(id); }} disabled={!!testing}>{testing === id ? "Sending…" : "Send me a test"}</SecondaryButton>
          {figure && <p className="bb-figure">{figure}</p>}
        </div>
      </li>
    );
  };

  return (
    <div className="es-page bb-page">
      <PageActions><PrimaryButton onClick={() => { void save(); }} disabled={saving || !dirty}>{saving ? "Saving…" : "Save"}</PrimaryButton></PageActions>
      {anyOn && !hasAddress && (
        <section className="es-ask" aria-label="Needs you">
          <div><h2>Waiting for your postal address</h2><p>Emails that bring people back have to show it at the bottom.</p></div>
          <PrimaryButton onClick={() => { window.location.hash = "settings/general/address"; }}>Add your address</PrimaryButton>
        </section>
      )}
      <ol className="bb-line" aria-label="When each email goes">
        <li><strong>Ann buys for the first time</strong></li>
        <li data-email={draft.first_hello.enabled ? "on" : "off"}><strong>A hello</strong><span>{draft.first_hello.enabled ? `${helloWait} later` : "Off"}</span></li>
        <li><strong>No orders since</strong><span>{missedWait} go by</span></li>
        <li data-email={draft.missed_you.enabled ? "on" : "off"}><strong>We've missed you</strong><span>{draft.missed_you.enabled ? "Once, then we stop" : "Off"}</span></li>
      </ol>
      <ul className="bb-two">
        {card("first_hello", "A hello after the first order", <><WaitPick id="first_hello" value={draft.first_hello} onChange={(patch) => setDraft({ ...draft, first_hello: { ...draft.first_hello, ...patch } })} /> later, to people who said yes to email</>)}
        {card("missed_you", "We've missed you", <>After <WaitPick id="missed_you" value={draft.missed_you} onChange={(patch) => setDraft({ ...draft, missed_you: { ...draft.missed_you, ...patch } })} /> without an order</>)}
      </ul>
      {confirmNode}
    </div>
  );
}
