// News from Colophon on Home (24 December 2026): one tile at a time with a headline, a picture and perhaps a button, or a
// congratulations card with the shop's own website that its owner can save and share. Written by the platform into
// `platform/messages` (platformMessages.ts). Closing it closes it for the shop, and Colophon counts how many shops saw it
// and pressed its button.
import { useEffect, useRef, useState } from "react";
import { PrimaryButton, SecondaryButton } from "../riso/components";
import { pickNews, readDismissed, rememberDismissed, type NewsCard } from "../platformMessages";
import { platformMessagesSource, usePlatformMessagesDoc } from "../platformMessagesApi";

const browserStore = () => { try { return window.localStorage; } catch { return null; } };
const ids = (v: unknown): string[] => (v && typeof v === "object" ? Object.keys(v) : []);
/** A person who may not write there still sees and closes the tile; it is only not counted. */
const note = (what: "seen" | "pressed" | "closed", id: string) => void platformMessagesSource.noteNews(what, id).catch(() => {});

export function NewsTile({ enabled, onOpen }: { enabled: boolean; onOpen: (tab: string) => void }) {
  const raw = usePlatformMessagesDoc(enabled);
  const [closed, setClosed] = useState<string[] | null>(null);
  const [said, setSaid] = useState("");
  const seen = useRef<Set<string>>(new Set());
  const news = closed && enabled ? pickNews(raw, { closed }) : null;
  const id = news?.id;
  const any = raw !== null && pickNews(raw) !== null;

  // What the shop closed is read once, and only when there is something to show.
  useEffect(() => {
    if (!any || closed) return;
    let live = true;
    const here = readDismissed(browserStore());
    platformMessagesSource.readNews().then(
      (doc) => { if (live) { seen.current = new Set(ids(doc?.seen)); setClosed([...here, ...ids(doc?.closed)]); } },
      () => { if (live) setClosed(here); });
    return () => { live = false; };
  }, [any, closed]);
  useEffect(() => {
    if (!id || seen.current.has(id)) return;
    seen.current.add(id);
    note("seen", id);
  }, [id]);

  if (!news) return null;
  const { card } = news;
  const congrats = card.kind === "congrats";
  const close = () => { rememberDismissed(browserStore(), news.id); note("closed", news.id); setSaid(""); setClosed((c) => [...(c ?? []), news.id]); };
  const press = () => {
    note("pressed", news.id);
    if (card.button?.url) window.open(card.button.url, "_blank", "noopener");
    else if (card.button?.tab) onOpen(card.button.tab);
  };
  const save = async () => {
    try { await savePicture(card); setSaid("Saved to your downloads."); note("pressed", news.id); } catch { setSaid("This browser wouldn't save it. Take a screenshot instead."); }
  };
  return (
    <section className="rp-ht rp-hnews" data-tone={card.tint} data-kind={card.kind} aria-label={congrats ? "Congratulations from Colophon" : "News from Colophon"}>
      <div className="rp-hnews-words">
        <h2>{card.title}</h2>
        {congrats ? <>
          {card.story && <p>{card.story}</p>}
          {card.line && <p className="rp-hnews-line">{card.line}</p>}
          <p className="rp-hnews-from">colophon</p>
        </> : <p>{news.words}</p>}
        <div className="rp-hnews-foot">
          {congrats ? <PrimaryButton onClick={() => void save()}>Save the picture</PrimaryButton> : card.button && <PrimaryButton onClick={press}>{card.button.words}</PrimaryButton>}
          <SecondaryButton onClick={close}>Close</SecondaryButton>
          <span role="status">{said}</span>
        </div>
      </div>
      {card.picture ? <img src={card.picture} alt="" data-photo={congrats || card.photo ? "" : undefined} /> : congrats && <Cheer />}
    </section>
  );
}

/** A card without a picture of the website: bunting, in the tiles' own colours. */
const Cheer = () => (
  <svg viewBox="0 0 160 120" aria-hidden="true">
    <path d="M6 22c46 26 102 26 148 0" fill="none" stroke="#1f1e1b" strokeWidth="4" strokeLinecap="round" />
    <path d="M22 31l26 9-19 24z" fill="#fff" /><path d="M52 41l28 2-16 27z" fill="#a9e8c6" /><path d="M84 43l27-3-10 28z" fill="#1f1e1b" /><path d="M115 39l25-11-3 30z" fill="#ffcca2" />
    <circle cx="42" cy="94" r="7" fill="#b0dcff" /><circle cx="80" cy="102" r="5" fill="#fff" /><circle cx="118" cy="90" r="8" fill="#a9e8c6" />
  </svg>
);

const SIZE = 1200;
/** The card as a square picture, drawn in this browser and saved to the computer. */
async function savePicture(card: NewsCard) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const g = canvas.getContext("2d");
  if (!g) throw new Error("no canvas");
  const look = getComputedStyle(document.querySelector(".rp-hnews") ?? document.body);
  g.fillStyle = look.backgroundColor;
  g.fillRect(0, 0, SIZE, SIZE);
  if (card.picture) {
    const image = new Image();
    image.src = card.picture;
    await image.decode();
    const [x, y, w, h] = [50, 50, SIZE - 100, 640];
    const scale = Math.max(w / image.naturalWidth, h / image.naturalHeight);
    g.save();
    g.beginPath();
    g.roundRect(x, y, w, h, 40);
    g.clip();
    g.drawImage(image, x + (w - image.naturalWidth * scale) / 2, y, image.naturalWidth * scale, image.naturalHeight * scale);
    g.restore();
  }
  g.fillStyle = look.color;
  const write = (words: string, size: number, weight: number, y: number, most: number) => {
    g.font = `${weight} ${size}px ${look.fontFamily}`;
    const lines = [""];
    for (const word of words.split(" ")) {
      const next = `${lines[lines.length - 1]} ${word}`.trim();
      if (lines[lines.length - 1] && g.measureText(next).width > SIZE - 140) lines.push(word); else lines[lines.length - 1] = next;
    }
    lines.slice(0, most).forEach((line, i) => g.fillText(line, 70, y + i * size * 1.25));
    return y + Math.min(lines.length, most) * size * 1.25;
  };
  let y = write(card.title, 120, 600, card.picture ? 830 : 420, 1);
  y = write(card.name, 48, 600, y - 40, 1);
  write(card.story, 40, 400, y, 2);
  g.font = `600 38px ${look.fontFamily}`;
  g.fillText("colophon", 70, SIZE - 56);
  const link = document.createElement("a");
  link.href = canvas.toDataURL("image/png");
  link.download = `${card.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "card"}.png`;
  link.click();
}
