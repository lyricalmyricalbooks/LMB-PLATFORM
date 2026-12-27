import { lazy, Suspense, useId, useState, type ReactNode, type Ref } from "react";
import { ArrowRight, Check, MoveRight, X } from "lucide-react";
import { TileArt, type TileArtName } from "../riso/tileArt";
import { starterTheme, thumbUrl } from "../websiteChoice";
import { useOpenerShop } from "./openerShop";
import { ShopFront } from "./ShopFront";
import type { StartHomeWords, StartPage, StartRow } from "./startCards";
import "./setupHome.css";
import "./startHome.css";

const LiveShop = lazy(() => import("./LiveShop").then((m) => ({ default: m.LiveShop })));

export type SetFact = { id: string; art: TileArtName; title: string; note: string; onOpen: () => void };

/**
 * A new shop's Home (the new way to start, 27 December 2026): what the owner can do now as two or three big cards, what is
 * done as single lines, their website beside it, and everything Colophon already filled in. startCards.ts has the words.
 */
export function StartHome({ words, name, services, look, design, address, samples, set, strip, busy, note, leadRef, onCard, onRow, onEditWebsite, onOpenShop, onPractice, onTour, onNoTour }: {
  words: StartHomeWords;
  name: string;
  services: boolean;
  look: { theme: string; style?: string | null } | null;
  design?: any;
  address: string;
  /** Nothing of the owner's own is in the shop yet: the website shows samples. */
  samples: boolean;
  /** "Already set up for you". */
  set: SetFact[];
  /** The tour's strip still shows. */
  strip: boolean;
  busy?: boolean;
  /** Something couldn't be read. */
  note?: ReactNode;
  /** Where the top bar's Open button takes the owner while something is missing. */
  leadRef?: Ref<HTMLDivElement>;
  onCard: (id: StartPage) => void;
  onRow: (id: StartRow["id"]) => void;
  onEditWebsite: () => void;
  onOpenShop: () => void;
  onPractice: () => void;
  onTour: () => void;
  onNoTour: () => void;
}) {
  const titleId = useId(), setId = useId();
  const cards = words.cards.length > 0 && (
    <div className="rp-start-cards" data-start-next={words.lead === "cards" ? "" : undefined}>
      {words.cards.map((c) => (
        <button key={c.id} type="button" className="rp-start-card" data-card={c.id} data-tone={c.tone} disabled={busy} onClick={() => onCard(c.id)}>
          <TileArt name={c.art} />
          <span><strong>{c.title}</strong><small>{c.note}</small></span>
          <ArrowRight size={20} aria-hidden />
        </button>
      ))}
    </div>
  );
  return (
    <section className="rp-start" aria-labelledby={titleId} data-start-home={words.lead}>
      <header className="rp-start-head">
        <h1 id={titleId} className="rp-setup-h1">{words.title}</h1>
        <p>{words.sub}</p>
      </header>
      {note && <p role="alert" className="rp-setup-note">{note}</p>}
      <div className="rp-start-grid">
        {strip && (
          <section className="rp-start-strip" data-tone="lilac" aria-label="The tour">
            <TileArt name="list" />
            <span><strong>First time here?</strong><small>See where everything is, in six short stops.</small></span>
            <button type="button" className="rp-setup-pill" onClick={onTour}>Take the tour</button>
            <button type="button" className="rp-start-x" aria-label="Close" onClick={onNoTour}><X size={20} aria-hidden /></button>
          </section>
        )}
        <div className="rp-start-col" ref={leadRef} tabIndex={-1}>
          {words.lead === "ready" && (
            <section className="rp-start-lead" data-tone="mint" data-start-next="">
              <small>Whenever you like</small>
              <h2>Open your shop</h2>
              <p>Have a last look, then let people in. You can close it again at any time.</p>
              <button type="button" className="rp-setup-pill" data-big="" disabled={busy} onClick={onOpenShop}>Open my shop</button>
              <span className="rp-start-front"><ShopFront name={name} services={services} /></span>
            </section>
          )}
          {words.lead === "waiting" && (
            <section className="rp-start-lead" data-tone="sky" data-start-next="">
              <small>While you wait</small>
              <h2>{services ? "Book yourself in" : "Buy something from yourself"}</h2>
              <p>{services ? "Make a practice booking" : "Place a practice order"} to see what your customers will see. No money moves.</p>
              <button type="button" className="rp-setup-pill" data-big="" onClick={onPractice}>{services ? "Try a practice booking" : "Try a practice order"}</button>
              <TileArt name={services ? "calendar" : "receipt"} />
            </section>
          )}
          {cards}
          {words.rows.length > 0 && (
            <ul className="rp-start-rows" aria-label="Done so far">
              {words.rows.map((r) => (
                <li key={r.id}>
                  <button type="button" data-row={r.id} onClick={() => onRow(r.id)}>
                    <i data-state={r.state} aria-hidden="true">{r.state === "done" ? <Check size={17} strokeWidth={2.4} /> : r.state === "moved" ? <MoveRight size={17} /> : <em className="rp-start-spin" />}</i>
                    <span><strong>{r.title}{r.state === "done" && <span className="rp-sr-only"> (done)</span>}</strong><small>{r.note}</small></span>
                    <ArrowRight size={18} aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <Website shopName={name} look={look} design={design} address={address} samples={samples} onEdit={onEditWebsite} />
        {set.length > 0 && (
          <section className="rp-start-set" aria-labelledby={setId}>
            <h2 id={setId}>Already set up for you</h2>
            <p>Nothing to do here. Change any of it when you like.</p>
            <ul>{set.map((x) => (
              <li key={x.id}><button type="button" data-set={x.id} onClick={x.onOpen}><TileArt name={x.art} /><span><strong>{x.title}</strong><small>{x.note}</small></span></button></li>
            ))}</ul>
          </section>
        )}
      </div>
    </section>
  );
}

/** The shop as shoppers will see it, small. Drawn by the shop itself (LiveShop.tsx), the same window as everywhere else. */
function Website({ shopName, look, design, address, samples, onEdit }: { shopName: string; look: { theme: string; style?: string | null } | null; design?: any; address: string; samples: boolean; onEdit: () => void }) {
  const [broken, setBroken] = useState(false);
  const own = useOpenerShop();
  const running = !!own && !!design?.themeBase?.id;
  const theme = look?.theme ?? design?.themeBase?.id ?? null, style = look?.style ?? null;
  const picture = theme && starterTheme(theme, style) && !broken ? <img src={thumbUrl(theme, style)} alt="" decoding="async" onError={() => setBroken(true)} /> : null;
  return (
    <section className="rp-start-site" aria-label="Your website">
      <div>
        <span><strong>Your website</strong><small>{!running ? "Choose one to see your shop here" : samples ? "Samples fill it until you add your own" : address}</small></span>
        {running && <button type="button" className="rp-setup-pill" data-quiet="" onClick={onEdit}>Edit</button>}
      </div>
      <span className="rp-setup-shot" data-blank={(!running && !picture) || undefined}>
        {running ? (
          <Suspense fallback={picture}>
            <LiveShop shop={own} starter={theme} style={style} path="/" design={design} address={own.address || shopName} showDeviceSwitch={false} containScroll={false} />
          </Suspense>
        ) : picture ?? <span>{shopName || "Your shop"}</span>}
      </span>
    </section>
  );
}
