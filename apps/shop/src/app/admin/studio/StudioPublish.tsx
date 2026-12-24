// Publish (designer step 4, 23 December 2026): what shoppers see now beside what they will see, the changes in a few
// words, and whatever is still the starter's sample. The pictures are the shop's own page, drawn by pageCamera.ts.
import { useEffect, useState } from "react";
import { Dialog, PrimaryButton, SecondaryButton } from "../riso/components";
import { PagePicture } from "./PagePicture";
import type { Snap } from "./pageCamera";
import { changeChips, whereChanged } from "./publishWords";
import type { DiffItem } from "./designDiff";

type Shot = { live: Snap | null; draft: Snap | null };

export function StudioPublish({ items, firstTime, picture, sample, onFixSample, warning, health, busy, trying, onSchedule, onTry, onPublish, onClose }: {
  items: DiffItem[];
  /** Nothing was ever published, so shoppers see none of this yet. */
  firstTime: boolean;
  picture: (side: "live" | "draft", wanted: () => boolean) => Promise<Snap | null>;
  /** What is still the starter's ("headline and story"), or "". */
  sample: string; onFixSample: () => void;
  warning?: string | null;
  /** What Studio Health found on this page, or null when there is nothing to look at. */
  health: { text: string; onReview: () => void } | null;
  busy: boolean;
  /** Half the shoppers are trying a look now (Plan changes › Try it first); publishing ends that. */
  trying: boolean;
  onSchedule: () => void; onTry: () => void; onPublish: () => void; onClose: () => void;
}) {
  const [shot, setShot] = useState<Partial<Shot>>({});
  const nothing = items.length === 0;
  useEffect(() => {
    if (nothing) return;
    let open = true;
    const take = async () => {
      const draft = await picture("draft", () => open);
      if (open) setShot(s => ({ ...s, draft }));
      if (firstTime) return;
      const live = await picture("live", () => open);
      if (open) setShot(s => ({ ...s, live }));
    };
    void take();
    return () => { open = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const frame = (side: "live" | "draft") => <div className="studio-publish-shot" data-publish-shot={side} data-waiting={shot[side] === undefined || undefined}>
    {shot[side] ? <PagePicture snap={shot[side]} /> : shot[side] === null ? <p>This page couldn’t be pictured just now.</p> : <p className="rp-sr-only">Drawing the page…</p>}
  </div>;
  return (
    <Dialog open onClose={onClose} size="lg" mark={null} title={nothing ? "Nothing to publish yet" : "Ready to show this to shoppers?"} description={whereChanged(items)}
      footer={nothing ? undefined : <>
        {!firstTime && !trying && <SecondaryButton onClick={onTry}>Try it first</SecondaryButton>}
        <SecondaryButton onClick={onSchedule}>Choose a time</SecondaryButton>
        <PrimaryButton disabled={busy} onClick={onPublish}>Publish now</PrimaryButton>
      </>}>
      <div className="studio-publish" data-publish-review data-publish-empty={nothing || undefined}>
        {!nothing && <>
          <div className="studio-publish-sides">
            <figure><figcaption>Shoppers see now</figcaption>{firstTime
              ? <div className="studio-publish-shot" data-publish-shot="none"><p>Nothing of this yet. This is the first time you publish.</p></div> : frame("live")}</figure>
            <figure><figcaption>After you publish</figcaption>{frame("draft")}</figure>
          </div>
          <ul className="studio-publish-changes" aria-label="What changes" data-publish-count={items.length}>{changeChips(items).map(text => <li key={text}>{text}</li>)}</ul>
          {warning && <p className="studio-dialog-warn" role="status" data-publish-live-check-failed>{warning}</p>}
          {trying && <p className="studio-dialog-warn" role="status" data-publish-trying>Half your shoppers are trying another look. Publishing ends that. <button type="button" className="studio-link-button" onClick={onTry}>See how it’s going</button></p>}
          {sample && <div className="studio-publish-sample" data-publish-samples>
            <p>Still the sample: {sample}.</p>
            <SecondaryButton onClick={onFixSample}>Fix these first</SecondaryButton>
          </div>}
          {health && <p className="studio-publish-health" data-publish-health>{health.text} <button type="button" className="studio-link-button" onClick={health.onReview}>Take a look</button></p>}
        </>}
      </div>
    </Dialog>
  );
}
