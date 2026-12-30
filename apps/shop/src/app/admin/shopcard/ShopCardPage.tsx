// Customers › Shop card (30 December 2026): the card customers keep on their phone, who has it, what it looks like and
// how to hand it out. Each choice is saved as it is made. The card itself is drawn by features/site/shopcard/ShopPass.tsx,
// the same one the customer sees; functions/customerCards.js makes and reads the codes.
import { useCallback, useEffect, useRef, useState } from "react";
import { Gift, Link2, Palette, Printer, QrCode, Star, Upload } from "lucide-react";
import toast from "react-hot-toast";
import { CARD_COLOURS, CARD_PICTURES, cardInk, cleanShopCard, type CardShows, type ShopCard } from "../../../shared/shopCard";
import { shopNameFromSettings } from "../../../shared/shopIdentity";
import { accountsEnabled } from "../../features/site/customerAccounts";
import { faviconFor } from "../../features/site/favicon";
import { CardPicture } from "../../features/site/shopcard/CardPicture";
import { ScanCode, ShopPass, type PassLine } from "../../features/site/shopcard/ShopPass";
import { HOME_SIGN, MONEY_SIGN } from "../moneySign";
import { printPage } from "../overview/sharePoster";
import { keepPhoto } from "../PhotoField";
import { plainError } from "../plainError";
import { BoardTile } from "../riso/board";
import { Dialog, ErrorState, LoadingState, PageActions, PrimaryButton, SecondaryButton } from "../riso/components";
import { cardSignHtml, cardLink } from "./cardSign";
import { shopCardApi, type CardFigures } from "./shopCardApi";
import { CardSpeaksTile, NoteTile } from "./CardNotes";
import { Switch } from "./Switch";
import "./shopCard.css";

const PICTURE_NAMES: Record<(typeof CARD_PICTURES)[number], string> = { tiles: "Tiles", leaves: "Leaves", waves: "Waves", shelf: "Shelf" };
const SAMPLE_CODE = "CARD-23456789ABCDEFGHJKLM";

export function ShopCardPage({ settings, has, onSaved }: {
  settings: any; /** Which of these this shop has: a card never offers to show what the shop doesn't do. */ has: { points: boolean; visit: boolean; plan: boolean };
  onSaved: (patch: { shopCard: ShopCard }) => void;
}) {
  const [card, setCard] = useState(() => cleanShopCard(settings?.shopCard));
  const [figures, setFigures] = useState<CardFigures | null>(null), [failed, setFailed] = useState(false);
  const [sharing, setSharing] = useState(false), [adding, setAdding] = useState(false);
  const kept = useRef(card), alive = useRef(true), file = useRef<HTMLInputElement>(null), queue = useRef(Promise.resolve());

  const load = useCallback(() => { setFailed(false); shopCardApi.look().then((f) => { if (alive.current) setFigures(f); }, (e) => { console.warn("[admin] shop card", e); if (alive.current) setFailed(true); }); }, []);
  useEffect(() => { alive.current = true; load(); return () => { alive.current = false; }; }, [load]);

  /** Shown at once and saved in order; a change that couldn't be saved goes back, and says so. */
  const latest = useRef(card);
  const change = (patch: Partial<ShopCard>, said?: string) => {
    const next = (latest.current = { ...latest.current, ...patch });
    setCard(next);
    queue.current = queue.current.then(async () => {
      try { await shopCardApi.save(next); kept.current = next; onSaved({ shopCard: next }); if (said) toast.success(said); }
      catch (err) { if (latest.current === next) { latest.current = kept.current; if (alive.current) setCard(kept.current); } toast.error(plainError(err, "That didn't save")); }
    });
  };
  // Dragging through the colour box asks for dozens of colours: only the one they stop on is saved.
  const slide = useRef(0);
  const colourTo = (colour: string) => { setCard((c) => ({ ...c, colour })); window.clearTimeout(slide.current); slide.current = window.setTimeout(() => change({ colour }), 500); };
  const addPicture = async (picked: File | undefined) => {
    if (!picked) return;
    if (!picked.type.startsWith("image/")) { toast.error("Choose a picture (JPG, PNG or WebP)."); return; }
    setAdding(true);
    try { change({ picture: await keepPhoto(picked, "shop-card") }); } catch { toast.error("The picture couldn't be added. Try again."); }
    finally { if (alive.current) setAdding(false); if (file.current) file.current.value = ""; }
  };

  if (failed) return <ErrorState title="Your card couldn't be loaded" description="Nothing has been changed. Check your connection, then try again." onRetry={load} />;
  if (!figures) return <LoadingState label="Loading…" />;

  const shop = shopNameFromSettings(settings), icon = faviconFor(settings?.design), accounts = accountsEnabled(settings?.design);
  const { shows } = card;
  const lines = (of: CardShows): PassLine[] => ([
    { label: "Name", value: "Maya Chen" }, has.points && of.points && { label: "Next reward", value: `${HOME_SIGN}10 off` }, has.visit && of.visit && { label: "Next visit", value: "Sat, 2:00 p.m." },
    of.gift && { label: "Gift cards", value: `${HOME_SIGN}25` }, has.plan && of.plan && { label: "Member", value: "Monthly" },
  ] as (PassLine | false)[]).filter((l): l is PassLine => !!l);
  const pass = (look: Pick<ShopCard, "colour" | "picture">) => <ShopPass look={look} shop={shop} icon={icon} top={has.points && shows.points ? { label: "Points", value: "84" } : null} lines={lines(shows)} code={SAMPLE_CODE} codeLabel="A sample code" />;

  if (!settings?.shopCard && !card.on && !figures.cards) return (
    <div className="sc-page"><section className="sc-empty" aria-labelledby="sc-e">
      <div>
        <h2 id="sc-e">Your shop, on their&nbsp;phone</h2>
        <p>{accounts ? "A card your customers open on their phone. You scan it at the counter and know who they are." : "Customers keep the card in their account, and accounts are switched off. Switch them on first."}</p>
        <div className="sc-acts">{accounts ? <PrimaryButton onClick={() => change({ on: true }, "Your card is on")}>Make your card</PrimaryButton> : <PrimaryButton onClick={() => { window.location.hash = "settings/accounts"; }}>Open Customer accounts</PrimaryButton>}</div>
        <ul>
          {has.points && <li><Star size={20} aria-hidden />Their points and next reward</li>}
          <li><Gift size={20} aria-hidden />Their gift card balance, ready to spend</li>
          <li><QrCode size={20} aria-hidden />One scan at your counter</li>
        </ul>
      </div>
      <div className="sc-fan" aria-hidden="true">{pass({ colour: CARD_COLOURS[4].value, picture: "tiles" })}{pass({ colour: CARD_COLOURS[1].value, picture: "waves" })}{pass({ colour: CARD_COLOURS[0].value, picture: "shelf" })}</div>
    </section></div>
  );

  const SHOWN: [keyof CardShows, string, boolean][] = [["points", "Points and next reward", has.points], ["gift", "Gift card balance", true], ["visit", "Their next visit", has.visit], ["plan", "Membership", has.plan]];
  const preset = CARD_COLOURS.some((c) => c.value === card.colour), own = !(CARD_PICTURES as readonly string[]).includes(card.picture);
  const sales = `${MONEY_SIGN}${Math.round(figures.salesMinor / 100).toLocaleString("en-CA")}`;
  return (
    <div className="sc-page">
      {card.on && accounts && <PageActions><PrimaryButton icon={<QrCode size={16} aria-hidden />} onClick={() => setSharing(true)}>Share your card</PrimaryButton></PageActions>}
      <section className="rp-board sc-board" aria-label="Your card so far">
      <section className="sc-main" aria-labelledby="sc-h">
        <div>
          {figures.cards > 0 && <p className="sc-num">{figures.cards.toLocaleString("en-CA")}</p>}
          <h2 id="sc-h">{figures.cards ? figures.cards === 1 ? "customer has your card" : "customers have your card" : "Ready for your first customer"}</h2>
          <p>{!accounts ? "Accounts are switched off, so nobody can open it." : !card.on ? "It’s off. Everyone’s card is kept for when it’s back." : figures.cards ? figures.joined ? `${figures.joined.toLocaleString("en-CA")} joined this month` : "Nobody new this month yet" : "Stand the sign by your till, or send them the link."}</p>
          {accounts ? <footer><Switch on={card.on} label="Shop card" onChange={(on) => change({ on }, on ? "Your card is on" : "Your card is off")} /><span>{card.on ? "On" : "Off"}</span></footer>
            : <div className="sc-fix"><PrimaryButton onClick={() => { window.location.hash = "settings/accounts"; }}>Switch accounts on</PrimaryButton></div>}
        </div>
        <div className="sc-show" aria-hidden="true">{pass(card)}</div>
      </section>
      {figures.phones && <NoteTile phones={figures.phones} who={{ shop, icon, card }} on={card.on && accounts} onSent={(phones) => setFigures((f) => f && { ...f, phones })} />}
      <BoardTile title="Scanned at the counter" tone={figures.phones ? undefined : "apricot"} phone>
        <p className="rp-btile-big">{figures.scans ? figures.scans.toLocaleString("en-CA") : "Not yet"}</p>
        <p className="rp-btile-note">{figures.scans ? `${figures.scans === 1 ? "sale" : "sales"} this month, ${sales} in all` : "Scan a customer’s card at the till and their name is on the sale."}</p>
        <div className="rp-btile-foot"><SecondaryButton onClick={() => { window.location.hash = "stockroom/pos"; }}>Open the till</SecondaryButton></div>
      </BoardTile>
      {figures.phones && <CardSpeaksTile card={card} points={has.points} location={settings?.location} onChange={change} />}
      </section>
      <form className="sc-look" aria-labelledby="sc-l" onSubmit={(e) => e.preventDefault()}>
        <div className="sc-edit">
          <h2 id="sc-l">How it looks</h2>
          <fieldset><legend>Colour</legend>
            <div className="sc-dots">
              {CARD_COLOURS.map((c) => <button key={c.value} type="button" aria-label={c.label} aria-pressed={c.value === card.colour} style={{ background: c.value }} onClick={() => change({ colour: c.value })} />)}
              <label className="sc-other" data-on={preset ? undefined : ""}>{preset ? <Palette size={16} aria-hidden /> : <i aria-hidden="true" style={{ background: card.colour }} />}Other<input type="color" aria-label="Another colour" value={card.colour} onChange={(e) => colourTo(e.target.value)} /></label>
            </div>
          </fieldset>
          <fieldset><legend>Picture</legend>
            <div className="sc-pics">
              {CARD_PICTURES.map((name) => <button key={name} type="button" aria-label={PICTURE_NAMES[name]} aria-pressed={name === card.picture} onClick={() => change({ picture: name })}><CardPicture name={name} /></button>)}
              {own && <button type="button" aria-label="Your own picture" aria-pressed><CardPicture name={card.picture} /></button>}
              <button type="button" className="sc-up" disabled={adding} aria-busy={adding} onClick={() => file.current?.click()}><Upload size={20} aria-hidden />{adding ? "Adding…" : own ? "Change yours" : "Your own"}</button>
              <input ref={file} type="file" accept="image/*" hidden aria-label="Your own picture for the card" onChange={(e) => { void addPicture(e.target.files?.[0]); }} />
            </div>
          </fieldset>
          <fieldset><legend>What it shows</legend>
            <ul className="sc-shows">{SHOWN.filter(([, , here]) => here).map(([key, label]) => <li key={key}><span>{label}</span><Switch on={shows[key]} label={label} onChange={(on) => change({ shows: { ...latest.current.shows, [key]: on } })} /></li>)}</ul>
          </fieldset>
        </div>
        <div className="sc-prev" role="img" aria-label="Your card as a customer sees it">{pass(card)}</div>
      </form>
      {sharing && <ShareWindow card={card} shop={shop} icon={icon} link={cardLink(settings)} onChange={change} onClose={() => setSharing(false)} />}
    </div>
  );
}

function ShareWindow({ card, shop, icon, link, onChange, onClose }: { card: ShopCard; shop: string; icon: string; link: string; onChange: (patch: Partial<ShopCard>) => void; onClose: () => void }) {
  const copy = () => navigator.clipboard.writeText(link).then(() => toast.success("Link copied"), () => toast.error("That didn't copy. The link is under the button."));
  const print = () => cardSignHtml(link, shop, card, icon).then(printPage, () => toast.error("The sign couldn't be made. Try again."));
  const ink = cardInk(card.colour);
  return (
    <Dialog open onClose={onClose} savesItself title="Share your card" mark={{ icon: <QrCode size={20} aria-hidden />, tone: "lilac" }} size="lg">
      <div className="sc-share">
        <div className="sc-sign" style={{ background: card.colour, color: ink }}><p>{shop}</p><h3>Keep our card on your&nbsp;phone</h3><ScanCode text={link} label="The code on your sign" /><p>Point your camera here</p></div>
        <div className="sc-ways">
          <p className="sc-lead">Stand the sign by your till. They scan it, sign in, and the card is theirs.</p>
          <PrimaryButton icon={<Printer size={16} aria-hidden />} onClick={() => { void print(); }}>Print the sign</PrimaryButton>
          <SecondaryButton icon={<Link2 size={16} aria-hidden />} onClick={() => { void copy(); }}>Copy the link</SecondaryButton>
          <p className="sc-link">{link.replace(/^https?:\/\//, "")}</p>
          <ul className="sc-shows">
            <li><span>Offer it after someone pays online</span><Switch on={card.afterPay} label="Offer it after someone pays online" onChange={(afterPay) => onChange({ afterPay })} /></li>
            <li><span>Put it in order emails</span><Switch on={card.inReceipts} label="Put it in order emails" onChange={(inReceipts) => onChange({ inReceipts })} /></li>
          </ul>
        </div>
      </div>
    </Dialog>
  );
}
