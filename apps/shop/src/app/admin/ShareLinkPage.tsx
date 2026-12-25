// Marketing › Links › Share it: where the link goes, step by step, one place at a time. Each place gets its own address
// (`?from=`), so the results know where people came from. The steps were checked against Instagram's and TikTok's own help
// pages on 25 December 2026. Story picture: linkPagePicture.ts.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Copy, Download, Printer, Share2 } from "lucide-react";
import toast from "react-hot-toast";
import { linkAddressFor, LINK_WORDS, type LinkPlace } from "../../shared/linkPage";
import { copyText } from "./clipboard";
import { drawStory, storyLook, storyPhoto } from "./linkPagePicture";
import { printQr } from "./printQr";
import { Chips } from "./riso/popup";
import { Dialog, PrimaryButton, SecondaryButton, TextField } from "./riso/components";
import { qrPicture } from "./stockroom/qrCodesStore";

type Where = "instagram" | "tiktok" | "story" | "qr" | "other";
const PLACES: { value: Where; label: string }[] = [
  { value: "instagram", label: "Instagram bio" }, { value: "tiktok", label: "TikTok bio" }, { value: "story", label: "A Story" }, { value: "qr", label: "QR code" }, { value: "other", label: "Somewhere else" },
];
const plain = (url: string) => url.replace(/^https?:\/\//, "");
const saveFile = (href: string, name: string) => { const a = document.createElement("a"); a.href = href; a.download = name; a.click(); };

export function ShareLinkPage({ siteUrl, shop, design, photos, onClose }: { siteUrl: string; shop: string; design: any; /** The page's own photo and its products', to choose from for a Story. */ photos: string[]; onClose: () => void }) {
  const [where, setWhere] = useState<Where>("instagram");
  const address = (place?: LinkPlace) => linkAddressFor(siteUrl, place);
  const copy = (place?: LinkPlace, second?: boolean) => <Take url={address(place)} second={second} />;
  return (
    <Dialog open onClose={onClose} title="Share your link page" size="lg" savesItself mark={null}>
      <div className="lp-share">
        <Chips label="Where are you sharing it?" hideLabel options={PLACES} value={where} onChange={setWhere} />
        {where === "instagram" && <Steps steps={[
          <><b>Copy your link.</b>{copy("instagram")}</>,
          <><b>Open Instagram on your phone.</b> Go to your profile, then tap Edit profile, then Links.</>,
          <><b>Tap Add external link</b> (Add link on Android) and paste it. For the title, say what people get, like "Shop and bookings".</>,
          <><b>Tap Done,</b> then open your profile and tap the link once to try it.</>,
        ]} phone={address("instagram")} note="Instagram only lets you add links on a phone." />}
        {where === "tiktok" && <Steps steps={[
          <><b>Copy your link.</b>{copy("tiktok")}</>,
          <><b>Open TikTok on your phone.</b> Tap Profile, then Edit profile.</>,
          <><b>Next to Links, tap Add,</b> then paste it.</>,
        ]} phone={address("tiktok")} note="TikTok asks for 1,000 followers or a verified business account before it shows Links." />}
        {where === "story" && <Story shop={shop} design={design} photos={photos}>{copy("instagram", true)}</Story>}
        {where === "qr" && <Code url={address("qr")} />}
        {where === "other" && <div className="lp-share-other"><p>Paste it anywhere you can put a link: a WhatsApp or Facebook profile, your email signature, a text to a customer.</p>{copy()}</div>}
      </div>
    </Dialog>
  );
}

function Take({ url, second }: { url: string; /** Something else here is the main button. */ second?: boolean }) {
  const Button = second ? SecondaryButton : PrimaryButton;
  return <span className="lp-take"><span>{plain(url)}</span><Button size="sm" onClick={() => { void copyText(url, "Link"); }}><Copy size={15} aria-hidden /> Copy</Button></span>;
}

function useQr(url: string) {
  const [src, setSrc] = useState("");
  useEffect(() => { let live = true; setSrc(""); qrPicture(url, 10).then((s) => { if (live) setSrc(s); }, () => { /* the address is still there to copy */ }); return () => { live = false; }; }, [url]);
  return src;
}

function Steps({ steps, phone, note }: { steps: ReactNode[]; phone: string; note: string }) {
  const src = useQr(phone);
  return (
    <div className="lp-share-two">
      <div><ol className="lp-steps">{steps.map((s, i) => <li key={i}><div>{s}</div></li>)}</ol><p className="lp-hint">{note}</p></div>
      <figure className="lp-share-phone">{src ? <img src={src} alt="A code that opens your link on your phone" /> : null}<figcaption>At a computer? Point your phone's camera here to open your link there, then copy it.</figcaption></figure>
    </div>
  );
}

function Code({ url }: { url: string }) {
  const src = useQr(url);
  const print = async () => { if (!(await printQr({ url, shown: plain(url).replace(/\?.*$/, "") }).catch(() => false))) toast.error("Your browser stopped the print window. Allow pop-ups here, then try again."); };
  return (
    <div className="lp-share-two" data-code="">
      <figure className="lp-share-code">{src ? <img src={src} alt="QR code for your link page" /> : null}</figure>
      <div className="lp-share-say">
        <p>Put it on your counter, your packaging or a market sign. People point their phone's camera at it and your page opens.</p>
        <div className="lp-share-acts">
          <PrimaryButton onClick={() => { void print(); }}><Printer size={16} aria-hidden /> Print it</PrimaryButton>
          <SecondaryButton disabled={!src} onClick={() => saveFile(src, "link-page-code.gif")}><Download size={16} aria-hidden /> Save picture</SecondaryButton>
        </div>
      </div>
    </div>
  );
}

function Story({ shop, design, photos, children }: { shop: string; design: any; photos: string[]; children: ReactNode }) {
  const [words, setWords] = useState("New in the shop");
  const [photo, setPhoto] = useState(photos[0] || "");
  const [made, setMade] = useState<{ url: string; blob: Blob } | null>(null);
  const [trouble, setTrouble] = useState("");
  const round = useRef(0);
  useEffect(() => {
    const mine = ++round.current;
    const t = setTimeout(async () => {
      try {
        const image = await storyPhoto(photo), blob = await drawStory({ look: storyLook(design), words, shop, photo: image });
        if (mine !== round.current) return;
        setMade({ url: URL.createObjectURL(blob), blob });
        setTrouble(photo && !image ? "That photo couldn't be used, so this one has words only." : "");
      } catch { if (mine === round.current) setTrouble("The picture couldn't be made in this browser."); }
    }, 250);
    return () => clearTimeout(t);
  }, [words, photo, shop, design]);
  useEffect(() => () => { round.current += 1; }, []);
  useEffect(() => () => { if (made) URL.revokeObjectURL(made.url); }, [made]);
  const file = () => new File([made!.blob], "story.png", { type: "image/png" });
  // On a phone the picture goes straight to Instagram; elsewhere it is saved.
  const sends = !!made && typeof navigator !== "undefined" && !!navigator.canShare?.({ files: [file()] });
  const send = async () => { try { await navigator.share({ files: [file()] }); } catch (e) { if ((e as Error)?.name !== "AbortError") saveFile(made!.url, "story.png"); } };
  return (
    <div className="lp-share-two" data-story="">
      <div className="lp-share-make">
        <TextField label="Words on it" value={words} maxLength={LINK_WORDS.title} onChange={(e) => setWords(e.target.value)} />
        {photos.length > 0 && (
          <div role="group" aria-label="Photo" className="lp-share-photos">
            {photos.map((src, i) => <button key={src} type="button" aria-pressed={photo === src} aria-label={`Photo ${i + 1}`} onClick={() => setPhoto(src)}><img src={src} alt="" /></button>)}
            <button type="button" aria-pressed={!photo} onClick={() => setPhoto("")}>None</button>
          </div>
        )}
        <div className="lp-share-acts">
          {sends && <PrimaryButton onClick={() => { void send(); }}><Share2 size={16} aria-hidden /> Send to an app</PrimaryButton>}
          {sends ? <SecondaryButton onClick={() => saveFile(made!.url, "story.png")}><Download size={16} aria-hidden /> Save picture</SecondaryButton>
            : <PrimaryButton disabled={!made} onClick={() => saveFile(made!.url, "story.png")}><Download size={16} aria-hidden /> Save picture</PrimaryButton>}
        </div>
        <div className="lp-share-then"><p>Add it to your Story, tap the stickers, choose Link and paste this. There is room for the sticker under the words.</p>{children}</div>
      </div>
      <figure className="lp-share-story">{made ? <img src={made.url} alt={`Your Story picture: ${words}`} /> : null}{trouble && <figcaption role="status">{trouble}</figcaption>}</figure>
    </div>
  );
}
