// DESIGN PROTOTYPE ONLY: never merged.
import { useEffect, useState, type ReactNode } from "react";
import { Check, ChevronDown, Copy, Camera, Gift, Mail, MapPin, Megaphone, Package, Printer, Store, Users } from "lucide-react";
import { compilePreviewHtml, DEFAULT_SETTINGS, PreviewFrame, type NotificationSettings } from "../customerEmail";
import { risoCode } from "../emailTheme";
import { Board, BoardTile, Bars, Initials, ListCard, Meter, RowPic, type BoardTone } from "../riso/board";
import { MoreMenu } from "../riso/calm";
import { FormToggle } from "../riso/FormKit";
import { PageActions, PageHead, PrimaryButton, SecondaryButton, SelectField, Tabs, TextField } from "../riso/components";
import { qrPicture } from "../stockroom/qrCodesStore";
import "../emailSender.css";
import "../bringBack.css";
import "../newsletter.css";
import "../tellFriend.css";
import "./marketingMock.css";

const M = "/samples/home/";
const PRODUCTS = [{ title: "Stoneware mug", price: "CA$28.00", photo: `${M}mug.webp` }, { title: "Linen napkins", price: "CA$36.00", photo: `${M}napkins.webp` }] as any;
const q = () => (window as any).__query as URLSearchParams | undefined;

function Pick({ label, options, value }: { label: string; options: string[]; value: string }) {
  const [v, set] = useState(value);
  return <select className="es-pick" aria-label={label} value={v} onChange={(e) => set(e.target.value)}>{options.map((o) => <option key={o}>{o}</option>)}</select>;
}
function mail(words: { subject: string; body: string; buttonText: string }, products: any[], code?: string) {
  const id = products.length ? "first_hello" : "customer_welcome";
  const data = { ...DEFAULT_SETTINGS, brand: { ...DEFAULT_SETTINGS.brand }, [id]: { ...DEFAULT_SETTINGS[id], ...words, signoff: "The Fern & Kiln team" } } as NotificationSettings;
  const html = compilePreviewHtml(id, data, null, "Fern & Kiln", DEFAULT_SETTINGS, "en", products.length ? products : undefined);
  return code ? html.replace("CODEHERE", risoCode(code)) : html;
}

/* ---------- 1. Welcome offer ---------- */
export function WelcomeMock() {
  const [on, setOn] = useState(true);
  return (
    <div className="es-page mm-page">
      <PageHead title="Welcome offer" description="A thank-you for joining your list, to use on a first order." back={{ label: "Newsletter", onClick: () => {} }} />
      <PageActions><PrimaryButton disabled>Save</PrimaryButton></PageActions>
      <Board label="Welcome offer" wide>
        <BoardTile title="Everyone who joins your list gets" tone="lilac" className="mm-offer" media={<div className="tf-art" aria-hidden="true"><span data-tone="sky"><Mail /><b>Join the list</b><i>and confirm the email</i></span><span data-tone="mint"><Gift /><b>10% off</b><i>one code, one person</i></span></div>}>
          <p className="mm-say"><Pick label="What they get" value="10% off" options={["5% off", "10% off", "15% off", "Free shipping", "Something else"]} /> their first order,{" "}<br />to use within <Pick label="How long it lasts" value="14 days" options={["7 days", "14 days", "30 days", "Any time", "Another length"]} /></p>
          <div className="rp-btile-foot mm-switch"><FormToggle label="Send the welcome offer" checked={on} onChange={setOn} /></div>
        </BoardTile>
        <BoardTile title="Last 30 days" tone="mint" phone>
          <p className="rp-btile-big">19</p>
          <p className="rp-btile-note">first orders from 64 people who joined</p>
          <dl className="mm-dl"><div><dt>Sold to them</dt><dd>CA$1,140</dd></div><div><dt>Taken off</dt><dd>CA$114</dd></div></dl>
        </BoardTile>
      </Board>
      <ul className="bb-two">
        <li className="bb-card">
          <div className="bb-card-head"><div><h2>On your website</h2><p className="mm-tight">Your sign-up box and pop-up say what people get.</p></div></div>
          <div className="mm-site" aria-hidden="true">
            <div className="mm-pop">
              <img src={`${M}story.webp`} alt="" />
              <div><b>10% off your first order</b><span>Join our list for new pieces and studio news.</span><i>Your email</i><em>Join and save</em><small>Leave the list any time.</small></div>
            </div>
          </div>
          <div className="bb-card-foot"><SecondaryButton>Change it in Studio</SecondaryButton></div>
        </li>
        <li className="bb-card">
          <div className="bb-card-head"><div><h2>In their inbox</h2><p className="mm-tight">Goes once they confirm their email.</p></div></div>
          <div className="bb-mail"><PreviewFrame title="Welcome email" html={mail({ subject: "Welcome. Here's your 10% off", body: "Thank you for joining us. This code is yours alone, and it works once.\n\nCODEHERE\n\nUse it by January 7.", buttonText: "Start shopping" }, [], "HELLO-7K2M")} /></div>
          <div className="bb-card-foot"><SecondaryButton>Change the words</SecondaryButton><SecondaryButton>Send me a test</SecondaryButton></div>
        </li>
      </ul>
      <p className="mm-rules">One code for each person. It can't be used with another code, and people who have bought before don't get one.</p>
    </div>
  );
}

/* ---------- 2. Newsletter to a group ---------- */
const ALL = [["list", "Your mailing list", "Asked for your news", 412], ["buyers", "Past buyers", "Bought in the last two years", 268], ["both", "Mailing list and past buyers", "Each person once", 590]] as const;
const GROUPS = [["g1", "Best customers", "Spent the most with you", 38], ["g2", "Bought at the winter market", "Tagged winter market", 57], ["g3", "Haven't been back", "No order for a while", 91]] as const;
export function AudienceMock() {
  const [open, setOpen] = useState(q()?.get("open") === "1");
  const [id, setId] = useState("g1");
  const row = [...ALL, ...GROUPS].find((r) => r[0] === id)!;
  const item = (r: readonly [string, string, string, number]) => (
    <button key={r[0]} type="button" role="option" aria-selected={id === r[0]} onClick={() => { setId(r[0]); setOpen(false); }}>
      <span><b>{r[1]}</b><em>{r[2]}</em></span><strong>{r[3]}</strong>{id === r[0] ? <Check size={17} aria-hidden /> : <i />}
    </button>
  );
  return (
    <div className="mm-to">
      <span className="rp-label" id="mm-to">Send to</span>
      <button type="button" className="mm-to-btn" aria-expanded={open} aria-labelledby="mm-to" onClick={() => setOpen(!open)}><Users size={18} aria-hidden /><b>{row[1]}</b><span>{row[3]} people</span><ChevronDown size={18} aria-hidden /></button>
      {open ? (
        <div className="mm-to-list" role="listbox" aria-labelledby="mm-to">
          {ALL.map(item)}<p>Your groups</p>{GROUPS.map(item)}
        </div>
      ) : id.startsWith("g") && (
        <div className="mm-who"><span aria-hidden="true">{["Ann Leduc", "Priya Shah", "Tom Okafor", "Mei Lin"].map((n) => <Initials key={n} name={n} size={32} />)}</span><p>7 more in this group haven't said yes to email, so they're left out.</p></div>
      )}
    </div>
  );
}

/* ---------- 3. Cart reminders ---------- */
const CARTS = [
  { id: "a", title: "First reminder", line: <><Pick label="When" value="1 hour" options={["1 hour", "3 hours", "6 hours", "Another time"]} /> after they leave</>, on: true, fig: "41 sent, 9 bought", w: { subject: "You left something behind", body: "We've kept your cart for you.\n\n{{items_table}}", buttonText: "Go to your cart" }, code: "" },
  { id: "b", title: "Second reminder", line: <><Pick label="When" value="1 day" options={["1 day", "2 days", "Another time"]} /> after they leave</>, on: true, fig: "29 sent, 4 bought", w: { subject: "Still thinking it over?", body: "Write back if you have a question. A real person answers.\n\n{{items_table}}", buttonText: "Go to your cart" }, code: "" },
  { id: "c", title: "Last reminder", line: <><Pick label="When" value="3 days" options={["3 days", "5 days", "7 days", "Another time"]} /> after, with <Pick label="Offer" value="10% off" options={["no offer", "5% off", "10% off", "Free shipping", "Another offer"]} /></>, on: false, fig: "", w: { subject: "10% off what you left", body: "This is our last note about it. Your code works once, for three days.\n\nCODEHERE\n\n{{items_table}}", buttonText: "Finish my order" }, code: "BACK-4TQ9" },
];
export function CartMock() {
  const [on, setOn] = useState<Record<string, boolean>>({ a: true, b: true, c: false });
  const [tab, setTab] = useState("cart");
  const [shown, setShown] = useState(q()?.get("show") || "a");
  const c = CARTS.find((x) => x.id === shown)!;
  return (
    <div className="es-page bb-page mm-cart">
      <PageActions><PrimaryButton disabled>Save</PrimaryButton></PageActions>
      <Tabs variant="page" label="Which emails" value={tab} onChange={setTab} tabs={[{ id: "cart", label: "Left in the cart" }, { id: "after", label: "After an order" }]} />
      <div className="mm-cartgrid">
        <section className="mm-line" aria-label="When each reminder goes">
          <header><b>Ann leaves with a full cart</b><span>She has filled in her email at checkout.</span></header>
          <ol>
            {CARTS.map((x) => (
              <li key={x.id} data-on={on[x.id] || undefined} data-shown={x.id === shown || undefined} onClick={() => setShown(x.id)}>
                <div><button type="button" className="mm-open" aria-pressed={x.id === shown}>{x.title}</button><p>{x.line}</p>{on[x.id] && <em>{x.fig}</em>}</div>
                <button type="button" role="switch" className="es-switch" aria-checked={on[x.id]} aria-label={x.title} onClick={(e) => { e.stopPropagation(); setOn({ ...on, [x.id]: !on[x.id] }); }} />
              </li>
            ))}
          </ol>
          <footer>They stop the moment Ann buys, empties the cart or unsubscribes.</footer>
        </section>
        <section className="bb-card" aria-label={`Preview of ${c.title}`}>
          <div className="mm-prev"><h2>{c.title}</h2><SecondaryButton>Change the words</SecondaryButton><SecondaryButton>Send me a test</SecondaryButton></div>
          <div className="bb-mail"><PreviewFrame key={c.id} title={c.title} html={mail(c.w, PRODUCTS.slice(0, 1), c.code)} /></div>
        </section>
      </div>
    </div>
  );
}

/* ---------- 4. Campaign links ---------- */
type L = { id: string; name: string; to: string; icon: any; tone: BoardTone; visits: number; orders: number; sold: number };
const LINKS: L[] = [
  { id: "1", name: "Winter market poster", to: "Poster, opens your home page", icon: MapPin, tone: "sky", visits: 212, orders: 14, sold: 486 },
  { id: "2", name: "Card in every parcel", to: "Parcel card, opens New in", icon: Package, tone: "apricot", visits: 148, orders: 11, sold: 402 },
  { id: "3", name: "Mug launch", to: "Instagram, opens Stoneware mug", icon: Camera, Gift, Mail, tone: "lilac", visits: 390, orders: 9, sold: 252 },
  { id: "4", name: "Shop window", to: "Window sign, opens your home page", icon: Store, tone: "mint", visits: 67, orders: 3, sold: 96 },
  { id: "5", name: "Local paper advert", to: "Newspaper, opens Gifts", icon: Megaphone, tone: "sky", visits: 31, orders: 0, sold: 0 },
];
function Qr({ url, size }: { url: string; size: number }) {
  const [src, setSrc] = useState("");
  useEffect(() => { void qrPicture(url, 10).then(setSrc); }, [url]);
  return src ? <img className="mm-qr" src={src} alt="QR code" style={{ width: size, height: size }} /> : null;
}
const Stat = ({ n, word }: { n: ReactNode; word: string }) => <span className="mm-stat"><b>{n}</b>{word}</span>;
export function CampaignLinksMock() {
  if ((window as any).__mock === "newlink") return <NewLinkMock />;
  const max = 390;
  return (
    <div className="es-page mm-page">
      <PageActions><PrimaryButton>Make a link</PrimaryButton></PageActions>
      <Board label="At a glance">
        <BoardTile title="Selling the most" tone="mint" aside="Last 30 days" className="mm-best" media={<div className="mm-qrtile"><Qr url="https://fernandkiln.example/go/market" size={168} /></div>}>
          <p className="rp-btile-big" data-size="name">Winter market poster</p>
          <p className="rp-btile-line">1 in 15 visits became an order</p>
          <div className="rp-btile-foot"><SecondaryButton><Printer size={16} aria-hidden /> Print it again</SecondaryButton></div>
        </BoardTile>
        <BoardTile title="Visits from links" chart="sky" className="mm-wide">
          <p className="rp-btile-big">848</p>
          <Bars ends label="Visits each week" bars={[["Nov 27", 96], ["Dec 4", 174], ["Dec 11", 263], ["This week", 315]].map(([a, v], i) => ({ key: String(i), value: v as number, tip: `${a}: ${v} visits`, axis: String(a), strong: i === 3 }))} />
        </BoardTile>
      </Board>
      <ListCard label="Your links">
        <ul className="mm-links">
          {LINKS.map((l) => (
            <li key={l.id}>
              <RowPic icon={l.icon} tone={l.tone} />
              <span className="mm-name"><strong>{l.name}</strong><em>{l.to}</em></span>
              <span className="mm-visits">{l.visits} visits<Meter value={l.visits} of={max} label={`${l.visits} visits`} /></span>
              <Stat n={l.orders} word={l.orders === 1 ? "order" : "orders"} />
              <span className="mm-sold">{`CA$${l.sold}`}</span>
              <SecondaryButton size="sm"><Copy size={15} aria-hidden /> Copy link</SecondaryButton>
              <MoreMenu label={`More for ${l.name}`} actions={[{ label: "Print the QR code", onSelect: () => {} }, { label: "Change it", onSelect: () => {} }, { label: "Delete", tone: "danger", onSelect: () => {} }]} />
            </li>
          ))}
        </ul>
      </ListCard>
    </div>
  );
}
function NewLinkMock() {
  const [name, setName] = useState("Winter market poster");
  return (
    <>
      <PageHead title="New link" back={{ label: "Campaign links", onClick: () => {} }} />
      <PageActions><PrimaryButton>Save the link</PrimaryButton></PageActions>
      <div className="nl-two mm-new">
        <section className="nl-card">
          <TextField label="Name" value={name} onChange={(e) => setName(e.target.value)} hint="Only you see this." />
          <SelectField label="Where will people see it?" defaultValue="p"><option value="p">Poster or flyer</option><option>Card in a parcel</option><option>Market stall</option><option>Shop window</option><option>Instagram</option><option>Email</option><option>Somewhere else</option></SelectField>
          <SelectField label="What does it open?" defaultValue="h"><option value="h">Your home page</option><option>A product</option><option>A collection</option><option>Another page</option></SelectField>
          <SelectField label="Discount that fills itself in (optional)" defaultValue="n"><option value="n">None</option><option>MARKET10, 10% off</option></SelectField>
        </section>
        <div className="nl-stage mm-stage">
          <figure className="mm-poster"><Qr url="https://fernandkiln.example/go/winter-market" size={232} /><figcaption><b>fernandkiln.example/go/winter-market</b></figcaption></figure>
          <div className="mm-acts"><SecondaryButton><Copy size={16} aria-hidden /> Copy link</SecondaryButton><SecondaryButton><Printer size={16} aria-hidden /> Print</SecondaryButton></div>
        </div>
      </div>
    </>
  );
}
