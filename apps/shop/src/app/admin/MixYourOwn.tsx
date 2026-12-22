// Online store › Mix your own (approved 22 December 2026, option A "Choose from three"): pick a feel, colours and what
// matters, and see three finished websites with the shop's own products. Each picture is the real storefront, drawn small.
// Nothing is saved until Use this, which puts the website in the draft and keeps the one before for 30 days.
import { useEffect, useMemo, useRef, useState } from "react";
import { RefreshCw, X } from "lucide-react";
import { IconButton, PrimaryButton, SecondaryButton } from "./riso/components";
import { sampleShopBooks } from "../../designFirst/beforeShop";
import { shopNameFromSettings } from "../../shared/shopIdentity";
import { sellsBooks } from "../../shared/shopSells";
import { brandAccent } from "./studio/brandKit";
import { withLogoColours } from "./guidedStart";
import { logoColours } from "./studio/logoColours";
import { deliverPreviewState } from "./studio/studioWorkflow";
import { FEELS, FIRST_ANSWERS, MATTERS, MIX_COLOURS, MIX_SETS, mixThree, type ColourId, type Mix, type MixAnswers, type MatterId } from "./studio/starterMaker/mixYourOwn";
import { googleFontHref } from "../features/site/fonts";
import { liveProducts, shopInTheme } from "./shopInTheme";
import type { ShowAs } from "./websiteChoice";

type Props = {
  settings: any;
  sells?: string | null;
  showAs: ShowAs;
  busy?: boolean;
  onUse: (theme: any) => void;
  onPreview: (theme: any) => void;
  /** A preview is open over this page: Escape belongs to it. */
  covered?: boolean;
  onClose: () => void;
};

const WIDE = 1280, NARROW = 390;
const isPhone = () => typeof window !== "undefined" && window.innerWidth < 768;

/** One website, drawn by the real storefront and scaled to the card. A picture to look at: Preview opens the working one. */
function MixPicture({ state, name }: { state: any; name: string }) {
  const box = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(false);
  const [size, setSize] = useState({ scale: 0, height: 0, width: WIDE });
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => {
      const width = isPhone() ? NARROW : WIDE;
      const scale = el.clientWidth / width;
      if (scale > 0) setSize({ scale, width, height: Math.ceil(el.clientHeight / scale) });
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow || e.data?.type !== "PREVIEW_READY") return;
      // The picture is taller than a screen, so an opening that fills the screen would fill all of it.
      try {
        const doc = frame.current!.contentDocument!;
        if (!doc.getElementById("mix-picture")) {
          const style = doc.createElement("style");
          style.id = "mix-picture";
          style.textContent = `${isPhone() ? "" : ".fm-po{min-height:680px!important}.fm-split{min-height:640px!important}"}html{overflow:hidden!important}`;
          doc.head.append(style);
        }
      } catch { /* the picture still shows, with a taller opening */ }
      setReady(true);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);
  useEffect(() => { if (ready && state) deliverPreviewState(frame.current?.contentWindow, state, window.location.origin); }, [ready, state]);
  const src = `${window.location.origin}${(import.meta.env.BASE_URL || "/").replace(/\/$/, "")}/?preview=true`;
  return (
    <div ref={box} className="rp-mix-shot" aria-hidden="true" data-ready={ready && !!state || undefined}>
      {size.scale > 0 && <iframe ref={frame} src={src} title={`${name}, a picture`} tabIndex={-1}
        style={{ width: size.width, height: size.height, transform: `scale(${size.scale})` }} />}
    </div>
  );
}

export function MixYourOwn({ settings, sells, showAs, busy, onUse, onPreview, covered, onClose }: Props) {
  const [answers, setAnswers] = useState<MixAnswers>(FIRST_ANSWERS);
  const [set, setSet] = useState(0);
  const [mine, setMine] = useState<any[] | null>(null);
  const [logo, setLogo] = useState<string[] | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  // Each feel is named in its own letters.
  useEffect(() => {
    for (const f of FEELS) {
      const href = googleFontHref(f.heading);
      if (!href || document.querySelector(`link[href="${href}"]`)) continue;
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = href;
      document.head.append(link);
    }
  }, []);
  const goods = showAs.kind !== "services";

  useEffect(() => {
    let live = true;
    void liveProducts().then((list) => { if (live) setMine(list); });
    const url = typeof settings?.design?.logoUrl === "string" ? settings.design.logoUrl : "";
    if (url) void logoColours(url).then((found) => { if (live && found && brandAccent(found)) setLogo(found); }).catch(() => {});
    return () => { live = false; };
  }, [settings]);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    heading.current?.focus();
    return () => before?.focus?.();
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !covered) onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, covered]);

  // A shop with nothing for sale yet sees our sample products, and is told so.
  const sample = !!mine && !mine.length && goods;
  const books = useMemo(() => (!mine ? null : mine.length || !goods ? mine : sampleShopBooks(sells)), [mine, goods, sells]);
  const mixes: (Mix & { state: any })[] | null = useMemo(() => {
    if (!books) return null;
    const shop = { name: shopNameFromSettings(settings), design: settings?.design, books: goods ? books : [], covers: goods && sellsBooks(sells) };
    return mixThree(answers, shop, set).map((m) => {
      const theme = answers.colour === "logo" ? withLogoColours(m.theme, logo) : m.theme;
      return { ...m, theme, state: shopInTheme(theme, showAs, settings, sells, books) };
    });
  }, [answers, books, logo, set, settings, sells, showAs.kind, showAs.lead]); // eslint-disable-line react-hooks/exhaustive-deps

  const change = (next: Partial<MixAnswers>) => setAnswers((a) => ({ ...a, ...next }));
  const toggle = (id: MatterId) => change({ matters: answers.matters.includes(id) ? answers.matters.filter((m) => m !== id) : [...answers.matters, id] });
  const colours: { id: ColourId; name: string; dots: string[] }[] = [
    ...MIX_COLOURS.map((c) => ({ id: c.id as ColourId, name: c.name, dots: [c.colours.paper, c.colours.footer, c.colours.accent] })),
    ...(logo ? [{ id: "logo" as ColourId, name: "From my logo", dots: ["#ffffff", "#17181a", brandAccent(logo) || "#17181a"] }] : []),
  ];
  const list = mixes || [null, null, null];

  return (
    <div className="rp rp-mix" role="dialog" aria-modal="true" aria-labelledby="mix-title" data-testid="mix-your-own">
      <header className="rp-mix-bar">
        <h2 id="mix-title" ref={heading} tabIndex={-1}>Mix your own</h2>
        <div className="rp-mix-bar-acts">
          <SecondaryButton onClick={() => setSet((n) => (n + 1) % MIX_SETS)} disabled={!mixes}><RefreshCw size={16} aria-hidden /> <span className="rp-mix-more">Show me three more</span><span className="rp-mix-more-short">Three more</span></SecondaryButton>
          <IconButton label="Close" onClick={onClose}><X size={18} aria-hidden /></IconButton>
        </div>
      </header>
      <div className="rp-mix-body">
        <div className="rp-mix-choices">
          <fieldset>
            <legend>How should it feel?</legend>
            <div className="rp-mix-feels">
              {FEELS.map((f) => (
                <label key={f.id} className="rp-mix-pick">
                  <input type="radio" name="mix-feel" checked={answers.feel === f.id} onChange={() => change({ feel: f.id })} />
                  <strong data-feel={f.id}>{f.name}</strong><span>{f.line}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>Colours</legend>
            <div className="rp-mix-colours">
              {colours.map((c) => (
                <label key={c.id} className="rp-mix-pick">
                  <input type="radio" name="mix-colour" checked={answers.colour === c.id} onChange={() => change({ colour: c.id })} />
                  <i aria-hidden>{c.dots.map((d, i) => <b key={i} style={{ background: d }} />)}</i><span>{c.name}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>What matters most on your home page?</legend>
            <div className="rp-group-chips">
              {MATTERS.filter((m) => goods || !m.goodsOnly).map((m) => (
                <button key={m.id} type="button" className="rp-group-chip" aria-pressed={answers.matters.includes(m.id)} onClick={() => toggle(m.id)}>
                  {!goods && m.id === "new" ? "Services" : m.name}
                </button>
              ))}
            </div>
            {answers.matters.includes("other") && (
              <label className="rp-mix-other"><span>What is it?</span>
                <input type="text" className="rp-input" maxLength={80} value={answers.other || ""} onChange={(e) => change({ other: e.target.value })} placeholder="Our workshop, press, a map" />
              </label>
            )}
          </fieldset>
        </div>
        <div className="rp-mix-results">
          <ul aria-label="Three websites to choose from" aria-busy={!mixes || undefined}>
            {list.map((m, n) => (
              <li key={n} data-testid="mix-card">
                <MixPicture state={m?.state ?? null} name={m?.name || "Website"} />
                <div className="rp-mix-words">
                  <strong>{m?.name || "Making it…"}</strong>
                  <p>{m?.line || ""}</p>
                  <div className="rp-website-actions">
                    <PrimaryButton onClick={() => m && onUse(m.theme)} disabled={!m || busy} aria-label={m ? `Use ${m.name}` : undefined}>Use this</PrimaryButton>
                    <SecondaryButton onClick={() => m && onPreview(m.theme)} disabled={!m} aria-label={m ? `Preview ${m.name}` : undefined}>Preview</SecondaryButton>
                  </div>
                </div>
              </li>
            ))}
          </ul>
          <p className="rp-hint" role="status">{sample
            ? "Shown with sample products until you add your own. Shoppers see nothing until you publish."
            : `${goods ? "Made with your own products" : "Made with your own name and words"}${mixes?.some((m) => m.ours) ? ". Our photo fills in at the top until you add yours" : goods ? ", photos and words" : ""}. Shoppers see nothing until you publish, and you can switch back for 30 days.`}</p>
        </div>
      </div>
    </div>
  );
}
