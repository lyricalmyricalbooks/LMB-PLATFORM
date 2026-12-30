// "See it on your wall", full screen: the picture at its real size in a sample room, or on a photo of the shopper's own wall.
// The photo is read by the browser and never sent anywhere. Choices are the page's own, so what is picked here is what is
// picked there, and Add to bag is the page's button.
import { lazy, Suspense, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Camera, Check, DoorClosed, FileText, ImageUp, RotateCcw, Ruler, ScanLine, X } from "lucide-react";
import { getCopy } from "../../storeCopy";
import { smallPhotoUrl } from "../../photoSources";
import { Art, Measure, PAINTS, Room, ROOM_IDS, useBox } from "./rooms";
import { DOOR, frameOf, fromUnit, inUnit, keepIn, lengthText, pixelsPerCm, sheetOf, sizeText, wallSize, type RoomId } from "./wall";
import type { WallStripProps } from "./WallStrip";
import { hasLiveCamera } from "./liveCamera";

const LiveCamera = lazy(() => import("./LiveCamera"));

type Step = "room" | "ask" | "scale" | "mine";
type Point = { x: number; y: number };
type Photo = { url: string; w: number; h: number };
type Thing = "door" | "paper" | "other";
const ROOM_WORDS: Record<RoomId, [string, number]> = { sofa: ["pdpWallSofa", 200], desk: ["pdpWallDesk", 140], bed: ["pdpWallBed", 168], hall: ["pdpWallHall", 203] };
const listed = (words: string, n: number) => { const all = words.split(",").map((w) => w.trim()); return Array.from({ length: n }, (_, i) => all[i] || String(i + 1)); };

/** Opens the photo in this browser. Turned the right way up by the browser itself; rejects what isn't a picture. */
async function openPhoto(file: File): Promise<Photo> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    if (!img.naturalWidth) throw new Error("no picture");
    return { url, w: img.naturalWidth, h: img.naturalHeight };
  } catch (err) { URL.revokeObjectURL(url); throw err; }
}

export default function WallViewer({ design, product, view, unit, country, picks, variant, choices, buy, onClose }: WallStripProps & { onClose: () => void }) {
  const say = (key: string, vars?: Record<string, string>) => getCopy(design, key, vars);
  const box = useRef<HTMLDialogElement>(null), head = useId();
  const [step, setStep] = useState<Step>("room"), [room, setRoom] = useState<RoomId>("sofa"), [paint, setPaint] = useState(PAINTS[0]);
  const [photo, setPhoto] = useState<Photo | null>(null), [bad, setBad] = useState(false);
  const [thing, setThing] = useState<Thing>("door"), [other, setOther] = useState("");
  const [marks, setMarks] = useState<[Point, Point]>([{ x: 0, y: 0 }, { x: 0, y: 0 }]), [at, setAt] = useState<Point>({ x: 0, y: 0 });

  useEffect(() => {
    const el = box.current;
    if (el && !el.open) { if (typeof el.showModal === "function") el.showModal(); else el.setAttribute("open", ""); }
    const was = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => { document.documentElement.style.overflow = was; };
  }, []);
  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo.url); }, [photo]);
  // In the bag: leave "Added" up for a moment, then hand back to the page, where the bag opens.
  const closing = useRef(onClose);
  closing.current = onClose;
  const [bought, setBought] = useState(false);
  useEffect(() => { if (!bought) return; const t = window.setTimeout(() => closing.current(), 1100); return () => window.clearTimeout(t); }, [bought]);

  const full = (product.photos || []).find((x: any) => x?.url === view.photo);
  const size = wallSize(view, picks, variant), frame = frameOf(picks, variant?.name);
  const art = size && { src: smallPhotoUrl(full, 1600), crop: view.crop, ratio: view.ratio, w: size.w, h: size.h, frame };
  const thumb = art && { ...art, src: smallPhotoUrl(full, 320) };
  const words: [string, string] | undefined = size ? [lengthText(size.w, unit), lengthText(size.h, unit)] : undefined;
  const rooms = listed(say("pdpWallRooms"), 4), paints = listed(say("pdpWallPaints"), 6);
  const own = step !== "room", known = thing === "door" ? DOOR : thing === "paper" ? sheetOf(country) : fromUnit(Number(other.replace(",", ".")), unit);
  const perCm = pixelsPerCm(marks[0], marks[1], known);

  const take = async (file: File | undefined) => {
    if (!file) return;
    setBad(false);
    try {
      const next = await openPhoto(file);
      setPhoto(next);
      setMarks([{ x: next.w * 0.3, y: next.h * 0.22 }, { x: next.w * 0.3, y: next.h * 0.86 }]);
      setAt({ x: next.w * 0.62, y: next.h * 0.4 });
      setStep("scale");
    } catch { setBad(true); }
  };
  const picker = (label: string, icon: ReactNode, camera: boolean, main: boolean) => <label className={main ? `wv-go ${buy.look.className}` : "wv-ghost"} style={main ? buy.look.style : undefined}>
    {icon}{label}<input type="file" accept="image/*" {...(camera ? { capture: "environment" as const } : {})} onChange={(e) => { void take(e.target.files?.[0]); e.target.value = ""; }} />
  </label>;
  // The live camera, on phones that have it. If it can't open, the photo way is still there and says so.
  const [live, setLive] = useState<"" | "yes" | "lost">("");
  useEffect(() => { let here = true; void hasLiveCamera().then((yes) => { if (here && yes) setLive("yes"); }); return () => { here = false; }; }, []);
  const camera = live === "yes" && art && full;
  const cameraButton = (ready: boolean, open: () => void) => <button type="button" className={`wv-go ${buy.look.className}`} style={buy.look.style} disabled={!ready} aria-busy={!ready} onClick={open}><ScanLine size={20} aria-hidden />{ready ? say("pdpWallCamera") : say("pdpWallCameraWait")}</button>;
  const add = () => { if (buy.add()) setBought(true); else onClose(); };

  const chosen = choices.map((c, i) => <fieldset key={c.name} className="wv-pick"><legend>{c.label}{i === 0 && size && <span>{sizeText(size, unit)}</span>}</legend>
    <div data-long={c.values.some((v) => v.label.length > 11) || undefined}>{c.values.map((v) => <button key={v.value} type="button" aria-pressed={v.value === c.now} data-soldout={v.out || undefined} onClick={() => c.pick(v.value)}>{v.label}</button>)}</div></fieldset>);
  const bag = <button type="button" className={`wv-go ${buy.look.className}`} style={buy.look.style} disabled={buy.off || bought || buy.added} onClick={add}>{buy.added || bought ? <Check size={18} aria-hidden /> : null}{buy.label}{buy.price && !bought && !buy.added && <b translate="no">{buy.price}</b>}</button>;

  return <dialog ref={box} className="wv" data-step={step} aria-labelledby={head} onClose={onClose} onCancel={(e) => { e.preventDefault(); onClose(); }}>
    <div className="wv-scene">
      {!own && <Room room={room} paint={paint} art={art || undefined} words={words} />}
      {step === "ask" && <Room room={room} paint={paint} />}
      {photo && step === "scale" && <OnPhoto photo={photo}>{(px, move) => <Marks marks={marks} px={px} words={known ? lengthText(known, unit) : ""} names={[say("pdpWallTop"), say("pdpWallBottom")]}
        onMove={(i, to) => setMarks((m) => { const next = [...m] as [Point, Point]; next[i] = keepIn(to, photo.w, photo.h); return next; })} drag={move} />}</OnPhoto>}
      {photo && step === "mine" && art && words && <OnPhoto photo={photo}>{(px, move) => <g className="wv-hung" role="img" tabIndex={0} aria-label={say("pdpWallMove", { title: String(product.title || ""), size: sizeText(art, unit) })}
        transform={`translate(${at.x} ${at.y}) scale(${perCm})`} {...move((to) => setAt(keepIn(to, photo.w, photo.h)), at)}><Art {...art} soft /><Measure w={art.w} h={art.h} px={px * perCm} frame={frame} words={words} room={[at.x / perCm, (photo.w - at.x) / perCm]} /></g>}</OnPhoto>}
      {step === "ask" && <div className="wv-ask">
        <h2 id={head}>{say("pdpWallAskTitle")}</h2>
        {camera && <div className="wv-live-way"><Suspense fallback={cameraButton(false, () => {})}><LiveCamera src={smallPhotoUrl(full, 1600)} art={{ crop: view.crop, w: art.w, h: art.h, frame }} onFail={() => setLive("lost")}>{cameraButton}</LiveCamera></Suspense>
          <small>{say("pdpWallCameraLine", { size: sizeText(art, unit) })}</small><h3>{say("pdpWallPhotoWay")}</h3></div>}
        {live === "lost" && <p role="alert" className="wv-bad">{say("pdpWallCameraBad")}</p>}
        <p>{say("pdpWallAskText")}</p>
        <div className="wv-ways"><span className="wv-touch">{picker(say("pdpWallTake"), <Camera size={20} aria-hidden />, true, !camera)}</span>{picker(say("pdpWallChoose"), <ImageUp size={20} aria-hidden />, false, false)}</div>
        {bad && <p role="alert" className="wv-bad">{say("pdpWallBadPhoto")}</p>}
        <small>{say("pdpWallPrivate")}</small>
      </div>}
      <button type="button" className="wv-x" aria-label={say("pdpWallClose")} onClick={onClose}><X size={20} aria-hidden /></button>
      {step !== "scale" && <div className="wv-seg">
        <button type="button" aria-pressed={!own} onClick={() => setStep("room")}>{say("pdpWallRoomTab")}</button>
        <button type="button" aria-pressed={own} onClick={() => setStep(photo && perCm ? "mine" : "ask")}>{say("pdpWallOwnTab")}</button></div>}
    </div>
    {step === "scale" ? <aside className="wv-side">
      <div className="wv-top"><h2 id={head}>{thing === "door" ? say("pdpWallScaleDoor") : say("pdpWallScaleOther")}</h2><p>{say("pdpWallScaleText")}</p></div>
      <div className="wv-things">
        {([["door", DoorClosed, say("pdpWallDoor"), say("pdpWallDoorLine", { size: lengthText(DOOR, unit) })], ["paper", FileText, say("pdpWallPaper"), say("pdpWallPaperLine", { size: lengthText(sheetOf(country), unit) })], ["other", Ruler, say("pdpWallOther"), say("pdpWallOtherLine")]] as const)
          .map(([id, Icon, a, b]) => <button key={id} type="button" aria-pressed={thing === id} onClick={() => setThing(id)}><i><Icon size={20} aria-hidden /></i><span><strong>{a}</strong><small>{b}</small></span>{thing === id && <Check size={18} aria-hidden />}</button>)}
        {thing === "other" && <label className="wv-other">{say("pdpWallOtherLabel", { unit })}<input inputMode="decimal" autoFocus value={other} onChange={(e) => setOther(e.target.value)} /></label>}
      </div>
      <div className="wv-buy"><button type="button" className={`wv-go ${buy.look.className}`} style={buy.look.style} disabled={!perCm} onClick={() => setStep("mine")}>{say("pdpWallHang")}</button></div>
    </aside> : <aside className="wv-side">
      <div className="wv-top"><h2 id={step === "ask" ? undefined : head}>{product.title}</h2></div>
      {chosen}
      {!own && <><fieldset className="wv-rooms"><legend>{say("pdpWallRoom")}</legend><div>{ROOM_IDS.map((r, i) => <button key={r} type="button" aria-pressed={r === room} onClick={() => setRoom(r)}><span><Room room={r} paint={paint} art={thumb || undefined} /></span>{rooms[i]}</button>)}</div></fieldset>
        <fieldset className="wv-paint"><legend>{say("pdpWallPaint")}</legend><div>{PAINTS.map((c, i) => <button key={c} type="button" aria-pressed={c === paint} aria-label={paints[i]} title={paints[i]} style={{ background: c }} onClick={() => setPaint(c)} />)}</div></fieldset></>}
      {step === "mine" && <div className="wv-mine"><button type="button" onClick={() => setStep("scale")}><Ruler size={18} aria-hidden />{say("pdpWallCheck")}</button><button type="button" onClick={() => setStep("ask")}><RotateCcw size={18} aria-hidden />{say("pdpWallAnother")}</button></div>}
      <div className="wv-buy">{bag}<small>{own ? say("pdpWallNote") : say(ROOM_WORDS[room][0], { size: `${Math.round(inUnit(ROOM_WORDS[room][1], unit))} ${unit}` })}</small></div>
    </aside>}
  </dialog>;
}

type Move = (set: (to: Point) => void, from: Point) => Record<string, any>;
/** The shopper's photo, whole, with things on it in the photo's own pixels. `px` is screen pixels per photo pixel. */
function OnPhoto({ photo, children }: { photo: Photo; children: (px: number, move: Move) => ReactNode }) {
  const [ref, box] = useBox<HTMLDivElement>(), svg = useRef<SVGSVGElement>(null);
  const px = box.w ? Math.min(box.w / photo.w, box.h / photo.h) : 1;
  const spot = (e: { clientX: number; clientY: number }): Point => { const r = svg.current!.getBoundingClientRect(); return { x: (e.clientX - r.left) / px, y: (e.clientY - r.top) / px }; };
  const held = useRef<{ x: number; y: number } | null>(null);
  const move: Move = (set, from) => ({
    onPointerDown: (e: React.PointerEvent) => { e.preventDefault(); (e.currentTarget as Element).setPointerCapture?.(e.pointerId); (e.currentTarget as SVGElement).focus?.(); const p = spot(e); held.current = { x: p.x - from.x, y: p.y - from.y }; },
    onPointerMove: (e: React.PointerEvent) => { if (!held.current) return; const p = spot(e); set({ x: p.x - held.current.x, y: p.y - held.current.y }); },
    onPointerUp: () => { held.current = null; }, onPointerCancel: () => { held.current = null; },
    onKeyDown: (e: React.KeyboardEvent) => {
      const by = (e.shiftKey ? 20 : 4) / px, to = ({ ArrowLeft: [-by, 0], ArrowRight: [by, 0], ArrowUp: [0, -by], ArrowDown: [0, by] } as Record<string, [number, number]>)[e.key];
      if (to) { e.preventDefault(); set({ x: from.x + to[0], y: from.y + to[1] }); }
    },
  });
  return <div ref={ref} className="wv-photo">{box.w > 0 && <svg ref={svg} width={photo.w * px} height={photo.h * px} viewBox={`0 0 ${photo.w} ${photo.h}`}><image href={photo.url} width={photo.w} height={photo.h} />{children(px, move)}</svg>}</div>;
}

const INK = "var(--wv-ink,#1f1e1b)", PAPER = "var(--wv-paper,#fff)";
/** The two circles a shopper drags to the top and bottom of something they know the height of. */
function Marks({ marks, px, words, names, onMove, drag }: { marks: [Point, Point]; px: number; words: string; names: [string, string]; onMove: (i: 0 | 1, to: Point) => void; drag: Move }) {
  const [a, b] = marks, mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, wide = (words.length * 8.4 + 24) / px;
  return <g>
    <path d={`M${a.x} ${a.y}L${b.x} ${b.y}`} stroke={PAPER} strokeWidth={6 / px} /><path d={`M${a.x} ${a.y}L${b.x} ${b.y}`} stroke={INK} strokeWidth={3 / px} />
    {words && <g pointerEvents="none"><rect x={mid.x - wide / 2} y={mid.y - 15 / px} width={wide} height={30 / px} rx={15 / px} fill={INK} /><text x={mid.x} y={mid.y + 5 / px} fontSize={15 / px} fontWeight="600" textAnchor="middle" fill={PAPER} fontFamily="var(--body-font,system-ui,sans-serif)">{words}</text></g>}
    {marks.map((m, i) => <g key={i} className="wv-mark" role="slider" tabIndex={0} aria-label={names[i]} aria-valuenow={Math.round(m.y)} transform={`translate(${m.x} ${m.y}) scale(${1 / px})`} {...drag((to) => onMove(i as 0 | 1, to), m)}>
      <circle r="30" fill="transparent" /><circle r="17" fill={PAPER} stroke={INK} strokeWidth="3" /><path d="M0-6v12M-4-3l4-4 4 4M-4 3l4 4 4-4" fill="none" stroke={INK} strokeWidth="2" /></g>)}
  </g>;
}
