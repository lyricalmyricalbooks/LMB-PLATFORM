import { useEffect, useState } from "react";
import { adminApi } from "./api";
import { SocialFeedDialog } from "./SocialFeedDialog";
import {
  ActionMenu, ErrorState, LoadingState, PrimaryButton, SecondaryButton, StatusBadge, useConfirm,
} from "./riso/components";
import {
  CHANNELS, PLACE_WORDS, connectOutcome, socialError, whenText, type NetworkStatus, type SocialNetwork, type SocialStatus,
} from "./socialChannels";

import { BoardTile, Photo, type BoardTone } from "./riso/board";
import { productPhoto } from "./productPhoto";
import { priceInfo, publicationState } from "./catalogList";
import { useShopWords } from "./shopWords";
import { BrandLogo, type BrandId } from "../components/brand/BrandLogo";
import "./marketing.css";

const LOGOS: Record<SocialNetwork | "google", BrandId[]> = { meta: ["facebook", "instagram"], pinterest: ["pinterest"], tiktok: ["tiktok"], google: ["google", "youtube"] };
const Logos = ({ of }: { of: keyof typeof LOGOS }) => <span className="sc-logos">{LOGOS[of].map((id) => <BrandLogo key={id} id={id} size="lg" />)}</span>;

const LOOKS: Record<SocialNetwork | "google", BoardTone> = { meta: "sky", pinterest: "apricot", tiktok: "lilac", google: "mint" };

/** How one of the shop's own products sits in that place: a post, a pin, or a Shopping listing with its price. */
function InPlace({ of, item }: { of: keyof typeof LOGOS; item?: { name: string; src: string; price: string } }) {
  return (
    <span className="sc-place" data-tone={LOOKS[of]} data-of={of} aria-hidden="true">
      <span className="sc-post">
        {item ? <img src={item.src} alt="" loading="lazy" /> : <span className="sc-post-blank"><BrandLogo id={LOGOS[of][0]} size="lg" /></span>}
        {of === "google" && item ? <span className="sc-post-words"><b>{item.name}</b><span>{item.price}</span></span> : <span className="sc-post-lines"><i /><i /></span>}
      </span>
    </span>
  );
}

type Props = {
  /** Opens another admin page: "designer" (the website), "socialPosts", or a Settings page id. */
  onOpen: (page: string) => void;
  /** Where a network's sign-in page is opened; the page leaves the admin and comes back with `?social=`. */
  openSignIn?: (url: string) => void;
};

/** Takes `?social=…&network=…` off the address after reading it, so a reload doesn't say it again. */
function readOutcome() {
  const params = new URLSearchParams(window.location.search);
  const outcome = connectOutcome(params.get("social"), params.get("network"));
  if (params.has("social")) {
    params.delete("social");
    params.delete("network");
    const rest = params.toString();
    window.history.replaceState(window.history.state, "", `${window.location.pathname}${rest ? `?${rest}` : ""}${window.location.hash}`);
  }
  return outcome;
}

/**
 * Sales channels (code plan 27.5), like Shopify's: the website, then Facebook & Instagram, Pinterest and TikTok (connect,
 * send your products to their catalogs, disconnect) and Google & YouTube (the Google link in Settings). While the
 * platform's social link is off, each channel says it is coming and Facebook, Instagram and Pinterest keep the by-hand
 * steps with the product file (SocialFeedDialog, plan 24.7).
 */
export function SalesChannels({ onOpen, openSignIn = (url) => window.location.assign(url) }: Props) {
  const [status, setStatus] = useState<SocialStatus | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>("load");
  const [notice, setNotice] = useState<{ tone: "success" | "warning" | "danger"; text: string } | null>(null);
  const [byHand, setByHand] = useState(false);
  // The products on sale: their photos are the website tile, and the by-hand steps send them.
  const [books, setBooks] = useState<any[] | null>(null);
  const w = useShopWords();
  const [confirm, confirmNode] = useConfirm();

  const load = async () => {
    setBusy("load");
    setLoadError(null);
    try { setStatus(await adminApi.social("status")); } catch (err) { setLoadError(socialError(err, "load your sales channels")); } finally { setBusy(null); }
  };

  useEffect(() => {
    setNotice(readOutcome());
    load();
    adminApi.getAllBooks({ includePrivate: false }).then(setBooks).catch(() => setBooks([]));
  }, []);

  const run = async (key: string, job: () => Promise<void>) => {
    setBusy(key);
    try { await job(); } finally { setBusy(null); }
  };

  const connect = (network: SocialNetwork) => run(`connect-${network}`, async () => {
    try {
      const { url } = await adminApi.social("connect", { network, returnUrl: `${window.location.origin}${window.location.pathname}#channels` });
      if (url) openSignIn(url);
    } catch (err) { setNotice({ tone: "danger", text: socialError(err, "open the sign-in page") }); }
  });

  const sendCatalog = (n: NetworkStatus) => run(`catalog-${n.network}`, async () => {
    try {
      await adminApi.social("sendCatalog", { network: n.network });
      setNotice({ tone: "success", text: `Products sent to ${n.name}. Updated daily.` });
      await load();
    } catch (err) { setNotice({ tone: "danger", text: socialError(err, `send your products to ${n.name}`) }); }
  });

  const disconnect = async (n: NetworkStatus) => {
    const ok = await confirm({
      title: `Disconnect ${n.name}?`,
      message: `Scheduled posts to ${n.name} won't go out.`,
      confirmLabel: "Disconnect",
    });
    if (!ok) return;
    await run(`disconnect-${n.network}`, async () => {
      try { await adminApi.social("disconnect", { network: n.network }); setNotice({ tone: "success", text: `${n.name} is disconnected.` }); await load(); }
      catch (err) { setNotice({ tone: "danger", text: socialError(err, `disconnect ${n.name}`) }); }
    });
  };

  const openByHand = () => setByHand(true);
  const live = (books || []).filter((b) => publicationState(b) === "published");
  const photos = live.map((b) => ({ id: b.id, name: b.title || "", src: productPhoto(b), price: priceInfo(b).text })).filter((p) => p.src);
  const itemFor = (i: number) => (photos.length ? photos[i % photos.length] : undefined);

  if (busy === "load" && !status) return <LoadingState label="Loading your sales channels…" />;
  if (loadError && !status) return <ErrorState title="Sales channels didn't load" description={loadError} onRetry={load} />;

  const enabled = !!status?.enabled;
  const BUSY_WORDS: Record<string, string> = { connect: "Opening the sign-in page…", catalog: "Sending your products…", disconnect: "Disconnecting…" };
  const busyLine = (network: string) => {
    const [step, id] = (busy || "").split("-");
    return id === network ? BUSY_WORDS[step] : "";
  };
  const guard = (job: () => void) => () => { if (!busy) job(); };

  // The website first, wide and mint with the shop's own photos, then a card for each other place: its logo, where it
  // stands, and connecting as its own button. Everything else sits in the ⋯ menu.
  return (
    <div className="rp-stack" data-testid="sales-channels">
      {notice && (
        <div role={notice.tone === "danger" ? "alert" : "status"} className="rp-alert" data-tone={notice.tone === "success" ? undefined : notice.tone}>
          <span className="rp-alert-glyph" aria-hidden="true">{notice.tone === "success" ? "✓" : "!"}</span>
          <div className="rp-alert-text"><span className="rp-alert-detail">{notice.text}</span></div>
        </div>
      )}

      <ul className="sc-list" aria-label="Where you sell">
        <li className="sc-site" data-channel="website">
          <BoardTile title="Online store" tone="mint" aside={<StatusBadge tone="success" glyph={false}>On</StatusBadge>}
            media={photos.length ? photos.slice(0, 4).map((p) => <Photo key={p.id} src={p.src} name={p.name} />) : undefined}>
            <p className="rp-btile-big" data-size="name">{live.length ? `${live.length} ${w(live.length === 1 ? "book" : "books")} on sale` : "Your website"}</p>
            <p className="rp-btile-line">Every other place here sends shoppers to it.</p>
            <div className="rp-btile-foot"><PrimaryButton onClick={() => onOpen("designer")}>Open designer</PrimaryButton></div>
          </BoardTile>
        </li>

        {CHANNELS.map((channel, i) => {
          const n = status?.networks.find((x) => x.network === channel.id);
          const available = enabled && !!n?.available;
          const lost = n?.problem === "lost";
          const places = n?.connected ? n.places.map((p) => `${PLACE_WORDS[p.kind]} ${p.name}`) : [];
          const sent = n?.connected && n.canSendCatalog ? (n.catalog ? `Products sent ${whenText(n.catalog.sentAt)}` : "Products not sent yet") : "";
          const line = busyLine(channel.id)
            || (n?.connected ? [n.accountName ? `Connected as ${n.accountName}` : "", places.join(", "), sent].filter(Boolean).join(". ")
              : lost ? "Connection lost. Connect again to keep posting." : channel.does);
          return (
            <li key={channel.id} className="sc" data-channel={channel.id} data-on={n?.connected || undefined}>
              <InPlace of={channel.id} item={itemFor(i)} />
              <div className="sc-top">
                <Logos of={channel.id} />
                {n?.connected ? <StatusBadge tone="success" glyph={false}>Connected</StatusBadge>
                  : lost ? <StatusBadge tone="warning" glyph={false}>Connection lost</StatusBadge>
                  : !available ? <StatusBadge tone="neutral" glyph={false}>Coming soon</StatusBadge> : null}
                {n?.connected ? (
                  <ActionMenu label={`Actions for ${channel.name}`} actions={[
                    { label: "Create a post", onSelect: () => onOpen("socialPosts") },
                    ...(n.canSendCatalog ? [{ label: n.catalog ? "Send products again" : "Send my products", onSelect: guard(() => sendCatalog(n)) }] : []),
                    { label: "Disconnect", tone: "danger", onSelect: guard(() => { void disconnect(n); }) },
                  ]} />
                ) : !available && channel.id !== "tiktok" ? <ActionMenu label={`Actions for ${channel.name}`} actions={[{ label: "Set up by hand", onSelect: openByHand }]} /> : null}
              </div>
              <div className="sc-low">
                <div>
                  <span className="sc-name">{channel.name}</span>
                  <span className="sc-line" role={lost ? "alert" : undefined}>{line}</span>
                </div>
                {!n?.connected && available && (
                  <SecondaryButton size="sm" disabled={!!busy} aria-label={`${lost ? "Connect again" : "Connect"} ${channel.name}`} onClick={() => connect(channel.id)}>
                    {lost ? "Connect again" : "Connect"}
                  </SecondaryButton>
                )}
              </div>
            </li>
          );
        })}

        <li className="sc" data-channel="google">
          <InPlace of="google" item={itemFor(CHANNELS.length)} />
          <div className="sc-top"><Logos of="google" /></div>
          <div className="sc-low">
            <div>
              <span className="sc-name">Google &amp; YouTube</span>
              <span className="sc-line">Free Shopping listings, with your Google sign-in</span>
            </div>
            <SecondaryButton size="sm" aria-label="Set up Google & YouTube in Settings" onClick={() => onOpen("general")}>Set up</SecondaryButton>
          </div>
        </li>
      </ul>

      <SocialFeedDialog open={byHand} onClose={() => setByHand(false)} books={books || []} />
      {confirmNode}
    </div>
  );
}
