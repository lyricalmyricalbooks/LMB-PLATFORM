// The shop card's voice (Customers › Shop card): a note to the phones that hold the card, one a week, and what the card
// says by itself. Only shown once cards can go to a phone's wallet (functions/cardNotes.js answers `phones`).
import { useState } from "react";
import { BellRing, MapPin, Star, Ticket } from "lucide-react";
import toast from "react-hot-toast";
import { NOTE_AWAY_DAYS, NOTE_MAX, cardInk, shopAddressLine, type CardSpeaks, type NoteTo, type ShopCard } from "../../../shared/shopCard";
import { plainError } from "../plainError";
import { Dialog, PrimaryButton, SecondaryButton, TextArea } from "../riso/components";
import { shopCardApi, type CardPhones } from "./shopCardApi";
import { lookUpPlace } from "./shopPlace";
import { Switch } from "./Switch";

const people = (n: number) => `${n.toLocaleString("en-CA")} ${n === 1 ? "person" : "people"}`;
const day = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { month: "short", day: "numeric" });
export type Who = { shop: string; icon: string; card: Pick<ShopCard, "colour"> };

/** A note as a phone shows it. */
function LockNote({ who, text, when }: { who: Who; text: string; when: string }) {
  return (
    <div className="sc-ln">
      {who.icon ? <img src={who.icon} alt="" /> : <i aria-hidden="true" style={{ background: who.card.colour, color: cardInk(who.card.colour) }}>{who.shop.trim().charAt(0).toUpperCase()}</i>}
      <div><p><b>{who.shop}</b><small>{when}</small></p><span>{text}</span></div>
    </div>
  );
}

export function NoteTile({ phones, who, on, onSent }: { phones: CardPhones; who: Who; on: boolean; onSent: (phones: CardPhones) => void }) {
  const [writing, setWriting] = useState(false), { note, nextAt, all } = phones;
  const said = !all ? "Once a customer adds your card to Google Wallet, you can send a note to their phone."
    : note ? `${note.cameIn ? `${people(note.cameIn)} came in since your last one.` : "It’s on their phones now."}${nextAt ? ` You can write again on ${day(nextAt)}.` : ""}`
      : "A short note, on the lock screen of everyone with your card in Google Wallet.";
  return (
    <section className="sc-note" data-phone aria-labelledby="sc-n">
      {note ? <LockNote who={who} text={note.text} when={day(note.at)} /> : <span className="sc-bell" aria-hidden="true"><BellRing size={24} /></span>}
      <div><h2 id="sc-n">Say something</h2><p>{said}</p></div>
      {all > 0 && !nextAt && on && <SecondaryButton onClick={() => setWriting(true)}>Write a note</SecondaryButton>}
      {writing && <NoteWindow phones={phones} who={who} onClose={() => setWriting(false)} onSent={onSent} />}
    </section>
  );
}

function NoteWindow({ phones, who, onClose, onSent }: { phones: CardPhones; who: Who; onClose: () => void; onSent: (phones: CardPhones) => void }) {
  const [text, setText] = useState(""), [to, setTo] = useState<NoteTo>("all"), [sending, setSending] = useState(false);
  const left = NOTE_MAX - text.length, words = text.replace(/\s+/g, " ").trim(), now = new Date();
  const groups = ([["all", "Everyone", phones.all], ["nearly", "Nearly at a reward", phones.nearly], ["away", "Not in lately", phones.away]] as [NoteTo, string, number | null][]).filter((g): g is [NoteTo, string, number] => g[2] !== null);
  const count = groups.find(([id]) => id === to)?.[2] ?? 0;
  const send = async () => {
    if (sending) return;
    setSending(true);
    try {
      const { sent } = await shopCardApi.say(words, to);
      const at = new Date();
      onSent({ ...phones, note: { text: words, at: at.toISOString(), cameIn: 0 }, nextAt: new Date(at.getTime() + 7 * 86_400_000).toISOString() });
      toast.success(`Sent to ${people(sent)}`);
      onClose();
    } catch (err) { toast.error(plainError(err, "Your note wasn't sent")); setSending(false); }
  };
  return (
    <Dialog open onClose={onClose} title="Say something" mark={{ icon: <BellRing size={20} aria-hidden />, tone: "apricot" }} size="lg"
      footer={<><SecondaryButton onClick={onClose}>Cancel</SecondaryButton><PrimaryButton icon={<BellRing size={16} aria-hidden />} disabled={!words || !count || sending} aria-busy={sending} onClick={() => { void send(); }}>{sending ? "Sending…" : `Send to ${people(count)}`}</PrimaryButton></>}>
      <div className="sc-write">
        <div>
          <TextArea label="Your note" rows={4} maxLength={NOTE_MAX} value={text} placeholder="We open late this Friday, until 9." onChange={(e) => setText(e.target.value)} hint={`${left} ${left === 1 ? "letter" : "letters"} left`} />
          <fieldset className="sc-f"><legend>Who gets it</legend>
            <div className="sc-who">{groups.map(([id, label, n]) => <button key={id} type="button" aria-pressed={id === to} disabled={!n} onClick={() => setTo(id)}><b>{label}</b><span>{n ? people(n) : "Nobody now"}</span></button>)}</div>
          </fieldset>
          <p className="sc-hint">{to === "away" ? `No scan at your counter in ${NOTE_AWAY_DAYS} days. ` : ""}One note a week, so people stay happy to keep your card.</p>
        </div>
        <figure className="sc-lock">
          <div><p>{now.toLocaleDateString("en-CA", { weekday: "long", month: "long", day: "numeric" })}<b>{now.toLocaleTimeString("en-CA", { hour: "numeric", minute: "2-digit" }).replace(/\s?[ap]\.?m\.?/i, "")}</b></p><LockNote who={who} text={words || "Your note shows here."} when="now" /></div>
          <figcaption>Each phone shows it a little differently.</figcaption>
        </figure>
      </div>
    </Dialog>
  );
}

/** What a card says by itself. Points and rewards only in a shop that gives them. */
export function CardSpeaksTile({ card, points, location, onChange }: { card: ShopCard; points: boolean; location: any; onChange: (patch: Partial<ShopCard>) => void }) {
  const [looking, setLooking] = useState(false), { speaks } = card, address = shopAddressLine(location);
  const set = (key: keyof CardSpeaks, on: boolean) => onChange({ speaks: { ...speaks, [key]: on } });
  const nearby = async (on: boolean) => {
    if (!on || card.place?.of === address) { set("nearby", on); return; }
    setLooking(true);
    const place = await lookUpPlace(location);
    setLooking(false);
    if (!place) { toast.error("The map couldn't find your address. Check it in Settings › General."); return; }
    onChange({ place, speaks: { ...speaks, nearby: true } });
  };
  // A shop that moved: the old place no longer counts (functions/walletCards.js), so it reads as off until it is looked up again.
  const near = speaks.nearby && !!address && card.place?.of === address;
  const rows: [keyof CardSpeaks, typeof Star, string, string, boolean][] = [
    ...(points && card.shows.points ? [["points", Star, "Points go up", "Right after they buy", speaks.points] as const] : []),
    ...(points ? [["reward", Ticket, "A reward is ready", "The moment they earn it", speaks.reward] as const] : []),
    ["nearby", MapPin, "They’re nearby", looking ? "Finding your shop…" : "When they pass your shop", near],
  ] as [keyof CardSpeaks, typeof Star, string, string, boolean][];
  return (
    <section className="sc-self" data-phone aria-labelledby="sc-s">
      <h2 id="sc-s">It also speaks up by itself</h2>
      <ul>{rows.map(([key, Icon, title, when, on]) => (
        <li key={key}>
          <i aria-hidden="true"><Icon size={22} /></i>
          <div><strong>{title}</strong><span>{key === "nearby" && !address ? <a href="#settings/general/address">Add your shop’s address first</a> : when}</span></div>
          <Switch on={on} label={title} disabled={key === "nearby" && (looking || !address)} onChange={(next) => { if (key === "nearby") void nearby(next); else set(key, next); }} />
        </li>
      ))}</ul>
    </section>
  );
}
