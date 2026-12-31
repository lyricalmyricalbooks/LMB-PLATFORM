// Newsletter › Welcome offer: what someone gets for joining the list, how long they have to use it, and how it looks on
// the website and in their inbox. Off until the owner turns it on. The server makes each person's code once they confirm
// their email and checks it is a first order (functions/welcomeOfferJobs.js); this page only saves the choices.
import { useEffect, useMemo, useRef, useState } from "react";
import { Gift, Mail } from "lucide-react";
import toast from "react-hot-toast";
import { auth } from "../../lib/firebase";
import type { StudioLocation } from "../lib/studioLocation";
import { emailDefaultsFor, withShopEmailWords } from "../../shared/shopSells";
import { LONGEST_WELCOME_DAYS, welcomeChoice, welcomeTest, welcomeWords, type WelcomeChoice } from "../../shared/welcomeOffer";
import { pressName } from "../features/site/shopIdentity";
import { getCopy } from "../features/site/storeCopy";
import { buildStorefrontTokenVars } from "../features/site/themeTokens";
import { welcomeLine } from "../features/site/welcomeOffer";
import { adminApi } from "./api";
import { compilePreviewHtml, DEFAULT_SETTINGS, PreviewFrame, type NotificationSettings } from "./customerEmail";
import { openEmailNext } from "./emailMoments";
import { previewProducts } from "./emailPreviewData";
import { emailSenderData } from "./emailSenderApi";
import { MONEY_SIGN } from "./moneySign";
import { NumberPick, OfferPick, type OfferChoice } from "./OfferPick";
import { plainError } from "./plainError";
import { FormToggle } from "./riso/FormKit";
import { Board, BoardTile } from "./riso/board";
import { ErrorState, LoadingState, PageActions, PageHead, PrimaryButton, SecondaryButton, useConfirm } from "./riso/components";
import { useSettingsDirty } from "./settingsDirty";
import { useShopSells } from "./shopWords";
import "./emailSender.css";
import "./bringBack.css";
import "./tellFriend.css";
import "./welcomeOffer.css";

const PAGE = { label: "Welcome offer", hash: "newsletter/welcome" };
const OFFERS: OfferChoice[] = [
  { id: "5", label: "5% off", offer: { type: "percentage", value: 5 } },
  { id: "10", label: "10% off", offer: { type: "percentage", value: 10 } },
  { id: "15", label: "15% off", offer: { type: "percentage", value: 15 } },
  { id: "freeship", label: "Free shipping", offer: { type: "freeship", value: 0 } },
];
const DAYS = [7, 14, 30];
export type WelcomeFigures = { sent: number; orders: number; sold: number; saved: number };

const money = (cents: number) => `${MONEY_SIGN}${(cents / 100).toLocaleString("en-CA", cents % 100 ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : undefined)}`;

/** "14 days", "any time", or a number of days of the owner's own. */
function DaysPick({ value, onChange }: { value: number | null; onChange: (days: number | null) => void }) {
  const listed = value === null || DAYS.includes(value);
  const [own, setOwn] = useState(!listed);
  const typing = own || !listed;
  return (
    <>
      <select className="es-pick" aria-label="How long the code works" value={typing ? "own" : value === null ? "any" : value} onChange={(e) => {
        setOwn(e.target.value === "own");
        onChange(e.target.value === "own" ? value ?? 60 : e.target.value === "any" ? null : Number(e.target.value));
      }}>
        {DAYS.map((d) => <option key={d} value={d}>{d} days</option>)}
        <option value="any">Any time</option>
        <option value="own">Another length</option>
      </select>
      {typing && <> <NumberPick label={`Days, 1 to ${LONGEST_WELCOME_DAYS}`} value={value ?? 60} min={1} max={LONGEST_WELCOME_DAYS} onChange={onChange} /> {value === 1 ? "day" : "days"}</>}
    </>
  );
}

/** The sign-up box in the shop's own colours and words, over one of its photos. */
function OnTheSite({ design, choice, photo }: { design: any; choice: WelcomeChoice; photo: string }) {
  const css = useMemo(() => `.wo-site{${buildStorefrontTokenVars(design || {})}--wo-bg:${design?.backgroundColor || "var(--rp-ink)"};--wo-ink:rgb(var(--fg-rgb));}`, [design]);
  const text = String(getCopy(design, "newsletterText") ?? "").trim();
  return (
    <div className="wo-site" aria-hidden="true">
      <style>{css}</style>
      {photo && <img src={photo} alt="" />}
      <div className="wo-box">
        <b>{getCopy(design, "newsletterHeading")}</b>
        <strong>{welcomeLine(design, choice.offer)}</strong>
        {text && <span>{text}</span>}
        <i>{getCopy(design, "newsletterPlaceholder")}</i>
        <em>{getCopy(design, "newsletterButton")}</em>
      </div>
    </div>
  );
}

export function WelcomeOffer({ settings, onBack, onOpenStudio }: { settings: any; onBack: () => void; onOpenStudio?: (at: StudioLocation) => void }) {
  const [saved, setSaved] = useState<any>(null);
  const [failed, setFailed] = useState(false);
  const [draft, setDraft] = useState<WelcomeChoice | null>(null);
  const [figures, setFigures] = useState<WelcomeFigures | null>(null);
  const [photo, setPhoto] = useState("");
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [confirm, confirmNode] = useConfirm();
  const sells = useShopSells();
  const alive = useRef(true);

  const load = () => {
    setFailed(false);
    adminApi.getNotificationSettings().then((found: any) => {
      if (!alive.current) return;
      setSaved(found || {}); setDraft(welcomeChoice(found?.welcome_offer));
    }, () => { if (alive.current) setFailed(true); });
  };
  useEffect(() => {
    alive.current = true;
    load();
    adminApi.getWelcomeFigures().then((f) => { if (alive.current && Number.isFinite(f?.sent)) setFigures(f); }, () => { /* the figures stay hidden */ });
    adminApi.getBooks(20).then((books: any[]) => { if (alive.current) setPhoto(previewProducts(books, () => "")[0]?.photo || ""); }, () => { /* the shop's own colour stays */ });
    return () => { alive.current = false; };
  }, []);

  const dirty = !!draft && JSON.stringify(draft) !== JSON.stringify(welcomeChoice(saved?.welcome_offer));
  useSettingsDirty("welcomeOffer", dirty);

  const leave = async () => !dirty || confirm({ title: "Leave without saving?", message: "Your changes on this page haven't been saved. Leaving discards them.", confirmLabel: "Leave without saving" });
  const goBack = async () => { if (await leave()) onBack(); };
  const head = <PageHead title="Welcome offer" description="A thank-you for joining your list, to use on a first order." back={{ label: "Newsletter", onClick: () => { void goBack(); } }} />;
  if (failed) return <>{head}<ErrorState title="This page couldn't be loaded" description="Nothing has been changed. Check your connection, then try again." onRetry={load} /></>;
  if (!draft) return <>{head}<LoadingState label="Loading…" /></>;

  const save = async () => {
    setSaving(true);
    try {
      await adminApi.setWelcomeOffer(draft);
      setSaved((prev: any) => ({ ...prev, welcome_offer: { ...prev?.welcome_offer, ...draft } }));
      toast.success("Saved");
    } catch (err) {
      toast.error(plainError(err, "That didn't save. Your choices are still on screen"));
    } finally {
      setSaving(false);
    }
  };
  const changeWords = async () => {
    if (!(await leave())) return;
    openEmailNext("welcome_offer", PAGE);
    window.location.hash = "settings/notifications";
  };
  const changeSite = async () => { if (await leave()) onOpenStudio?.({ templateId: "heroPage", leftTab: "text" }); };
  const french = settings?.design?.language === "fr";
  const sendTest = async () => {
    const email = auth.currentUser?.email || "";
    if (!email) { toast.error("Sign in again to send yourself a test."); return; }
    setTesting(true);
    try {
      await emailSenderData.call({ templateId: "welcome_offer", email, language: french ? "fr" : "en", ...welcomeTest(draft) });
      toast.success(`Sent to ${email}`);
    } catch (err) {
      toast.error(plainError(err, "The test email wasn't sent"));
    } finally {
      setTesting(false);
    }
  };

  const defaults = emailDefaultsFor(sells, DEFAULT_SETTINGS);
  const data = withShopEmailWords(sells, {
    ...defaults, ...saved, brand: { ...DEFAULT_SETTINGS.brand, ...saved?.brand }, welcome_offer: { ...defaults.welcome_offer, ...saved?.welcome_offer, ...draft },
  } as NotificationSettings, DEFAULT_SETTINGS);
  const shopName = String(settings?.communications?.fromName || "").trim() || pressName(settings);
  const hasAddress = ["street", "city", "state", "zip", "country"].some((k) => String(settings?.location?.[k] || "").trim());
  const isOn = welcomeChoice(saved?.welcome_offer).enabled;
  const gives = welcomeWords(draft.offer, MONEY_SIGN);

  return (
    <div className="es-page wo-page">
      {head}
      <PageActions><PrimaryButton onClick={() => { void save(); }} disabled={saving || !dirty}>{saving ? "Saving…" : "Save"}</PrimaryButton></PageActions>
      {draft.enabled && !hasAddress && (
        <section className="es-ask" aria-label="Needs you">
          <div><h2>Waiting for your postal address</h2><p>The email with the code has to show it at the bottom. Nobody is offered anything until it's there.</p></div>
          <PrimaryButton onClick={() => { window.location.hash = "settings/general/address"; }}>Add your address</PrimaryButton>
        </section>
      )}
      <Board label="Welcome offer" wide>
        <BoardTile title="Everyone who joins your list gets" tone="lilac" className="wo-offer" media={(
          <div className="tf-art" aria-hidden="true">
            <span data-tone="sky"><Mail /><b>Join the list</b><i>and confirm the email</i></span>
            <span data-tone="mint"><Gift /><b>{gives.charAt(0).toUpperCase() + gives.slice(1)}</b><i>one code, one person</i></span>
          </div>
        )}>
          <p className="wo-say">
            <span><OfferPick label="What they get" options={OFFERS} other="Something else" ownStart={20} value={draft.offer} onChange={(offer) => offer && setDraft({ ...draft, offer })} /> {draft.offer.type === "freeship" ? "on their first order," : "their first order,"}</span>{" "}
            <span>to use {draft.days === null ? "" : "within "}<DaysPick value={draft.days} onChange={(days) => setDraft({ ...draft, days })} /></span>
          </p>
          <div className="rp-btile-foot tf-switch"><FormToggle label="Send the welcome offer" checked={draft.enabled} onChange={(enabled) => setDraft({ ...draft, enabled })} /></div>
        </BoardTile>
        <BoardTile title="Last 30 days" tone="mint" phone>
          <p className="rp-btile-big">{figures ? figures.orders : "0"}</p>
          <p className="rp-btile-note">{figures?.sent ? `first ${figures.orders === 1 ? "order" : "orders"} from ${figures.sent.toLocaleString("en-CA")} ${figures.sent === 1 ? "person" : "people"} who joined` : isOn ? "Nobody has joined since it went on." : "First orders show here once it's on."}</p>
          {!!figures?.orders && <dl className="tf-month"><div><dt>Sold to them</dt><dd>{money(figures.sold)}</dd></div>{figures.saved > 0 && <div><dt>Taken off</dt><dd>{money(figures.saved)}</dd></div>}</dl>}
        </BoardTile>
      </Board>
      <ul className="bb-two">
        <li className="bb-card" aria-labelledby="wo-site">
          <div className="bb-card-head"><div><h2 id="wo-site">On your website</h2><p>Your sign-up box and pop-up say what people get.</p></div></div>
          <OnTheSite design={settings?.design} choice={draft} photo={photo} />
          {onOpenStudio && <div className="bb-card-foot"><SecondaryButton onClick={() => { void changeSite(); }}>Change it in the designer</SecondaryButton></div>}
        </li>
        <li className="bb-card" aria-labelledby="wo-mail">
          <div className="bb-card-head"><div><h2 id="wo-mail">In their inbox</h2><p>Goes once they confirm their email.</p></div></div>
          <div className="bb-mail"><PreviewFrame html={compilePreviewHtml("welcome_offer", data, null, shopName, defaults, french ? "fr" : "en")} title="Preview of the welcome email" /></div>
          <div className="bb-card-foot">
            <SecondaryButton onClick={() => { void changeWords(); }}>Change the words</SecondaryButton>
            <SecondaryButton onClick={() => { void sendTest(); }} disabled={testing}>{testing ? "Sending…" : "Send me a test"}</SecondaryButton>
          </div>
        </li>
      </ul>
      <p className="wo-rules">One code for each person. It can't be used with another code, and people who have bought before don't get one.</p>
      {confirmNode}
    </div>
  );
}
