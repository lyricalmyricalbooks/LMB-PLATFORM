// One social post, opened from the list: its photo and words, what happened at each place, and what it sold.
import { useEffect, useState } from "react";
import { putOnLinkPage, useLinkPageOn } from "./putOnLinkPage";
import { BrandLogo } from "../components/brand/BrandLogo";
import { MONEY_SIGN } from "./moneySign";
import { OrderRows } from "./OrderRows";
import { getOrdersCached } from "./ordersCache";
import { ActionMenu, Drawer, PrimaryButton, StatusBadge } from "./riso/components";
import { Facts, StoryPart } from "./riso/story";
import { PLACE_WORDS, postState, whenText, type SocialPost } from "./socialChannels";
import { PLACE_LOGO } from "./socialLogos";
import { postOrders, soldBy } from "./socialIdeas";

const STATE: Record<string, { tone: "success" | "danger" | "neutral"; label: string }> = {
  posted: { tone: "success", label: "Posted" }, failed: { tone: "danger", label: "Turned it down" }, sending: { tone: "neutral", label: "Posting…" },
};

export function PostStory({ post, posts, photo, slug, busy, onClose, onChange, onAgain, onRetry, onCancel }: {
  post: SocialPost; posts: SocialPost[]; photo: string; /** The product's page, or "" once it is gone. */ slug: string; busy: boolean; onClose: () => void;
  onChange: () => void; onAgain: () => void; onRetry: () => void; onCancel: () => void;
}) {
  const [orders, setOrders] = useState<any[] | null>(null);
  const linkPageOn = useLinkPageOn();
  const went = post.status === "posted" || post.status === "partly";
  useEffect(() => { let live = true; if (went) getOrdersCached().then((o) => { if (live) setOrders(o); }, () => { /* the post alone */ }); return () => { live = false; }; }, [went]);
  const waiting = post.status === "scheduled", trouble = post.status === "failed" || post.status === "partly";
  const mine = orders ? postOrders(post, posts, orders, slug) : [];
  const badge = postState(post);
  const more = [
    ...(waiting ? [{ label: "Cancel the post", tone: "danger" as const, onSelect: onCancel }] : []),
    ...(went && slug && linkPageOn ? [{ label: "Put on link page", onSelect: () => { void putOnLinkPage({ slug, title: post.bookTitle }); } }] : []),
    ...(trouble && slug ? [{ label: "Post it again as a new one", onSelect: onAgain }] : []),
  ];
  return (
    <Drawer open onClose={onClose} title={post.bookTitle} description={waiting ? `Goes out ${whenText(post.sendAt)}` : whenText(post.sendAt)}
      footerStart={more.length ? <ActionMenu label={`More for the ${post.bookTitle} post`} text="More" actions={more} /> : undefined}
      footer={waiting ? <PrimaryButton onClick={onChange}>Change it</PrimaryButton> : trouble ? <PrimaryButton onClick={onRetry} busy={busy}>Try again</PrimaryButton>
        : slug ? <PrimaryButton onClick={onAgain}>Post it again</PrimaryButton> : undefined}>
      <div className="so-story">
        {went && orders ? (
          <Facts facts={[
            { label: "Sold", value: `${MONEY_SIGN}${Math.round(soldBy(mine)).toLocaleString("en-US")}` },
            { label: "Orders", value: mine.length, note: mine.length ? "from people who came through it" : "none through its link yet" },
          ]} />
        ) : null}
        <StoryPart title="What it says" aside={<StatusBadge tone={badge.tone} glyph={false}>{badge.label}</StatusBadge>}>
          <figure className="so-post">{photo ? <img src={photo} alt={`Photo of ${post.bookTitle}`} /> : null}<p>{post.caption}</p></figure>
        </StoryPart>
        <StoryPart title={post.places.length === 1 ? "Where" : `The ${post.places.length} places`}>
          <ul className="so-places">
            {post.places.map((p) => {
              const r = post.results?.[p.id]; const s = r && STATE[r.state];
              return (
                <li key={p.id}><BrandLogo id={PLACE_LOGO[p.kind]} /><span><strong>{p.name}</strong><small>{r?.message || (r?.at && r.state === "posted" ? `${PLACE_WORDS[p.kind]}, ${whenText(r.at)}${r.privateOnly ? ". Only you can see it" : ""}` : PLACE_WORDS[p.kind])}</small></span>
                  {s ? <StatusBadge tone={s.tone} glyph={false}>{s.label}</StatusBadge> : null}</li>
              );
            })}
          </ul>
        </StoryPart>
        {mine.length ? <StoryPart title={mine.length === 1 ? "The order it brought" : `The ${mine.length} orders it brought`}><OrderRows orders={mine} /></StoryPart> : null}
      </div>
    </Drawer>
  );
}
