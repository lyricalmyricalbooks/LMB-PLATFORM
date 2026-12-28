// Publish (designer step 4, 23 December 2026): what shoppers see now beside what they will see, the changes in a few
// words, and whatever is still the starter's sample. The pictures are the shop's own page, drawn by pageCamera.ts.
import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { Dialog, PrimaryButton, SecondaryButton } from "../riso/components";
import { PagePicture } from "./PagePicture";
import type { Snap } from "./pageCamera";
import { changeChips, whereChanged } from "./publishWords";
import type { DiffItem } from "./designDiff";
import type { NewProblem } from "./publishCheck";

type Shot = { live: Snap | null; draft: Snap | null };

export function StudioPublish({ items, firstTime, picture, sample, onFixSample, products, services, warning, check, onFix, busy, trying, onSchedule, onTry, onPublish, onClose }: {
  items: DiffItem[];
  /** Nothing was ever published, so shoppers see none of this yet. */
  firstTime: boolean;
  picture: (side: "live" | "draft", wanted: () => boolean) => Promise<Snap | null>;
  /** What is still the starter's ("headline and story"), or "". */
  sample: string; onFixSample: () => void;
  /** The starter's sample products are standing in: whether they show in the designer, and how many the shop has of its own. */
  products?: { samples: boolean; own: number; add: () => void } | null;
  /** The same for the services on a price list; `closed` while online booking is off, so shoppers see none of them. */
  services?: { samples: "services" | "people" | null; own: number; closed: boolean; add: () => void; open: () => void } | null;
  warning?: string | null;
  /** Checks the pages the changes touch, on a computer and a phone, and says what is new (publishCheck.ts). */
  check: (wanted: () => boolean) => Promise<NewProblem[]>;
  onFix: (problem: NewProblem) => void;
  busy: boolean;
  /** Half the shoppers are trying a look now (Plan changes › Try it first); publishing ends that. */
  trying: boolean;
  onSchedule: () => void; onTry: () => void; onPublish: () => void; onClose: () => void;
}) {
  const [shot, setShot] = useState<Partial<Shot>>({});
  const [found, setFound] = useState<NewProblem[] | "looking" | "failed">("looking");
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
    // After the two pictures: the page that takes them draws one thing at a time.
    const look = () => check(() => open).then(list => { if (open) setFound(list); }, () => { if (open) setFound("failed"); });
    void take().then(look);
    return () => { open = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const frame = (side: "live" | "draft") => <div className="studio-publish-shot" data-publish-shot={side} data-waiting={shot[side] === undefined || undefined}>
    {shot[side] ? <PagePicture snap={shot[side]} /> : shot[side] === null ? <p>This page couldn’t be pictured just now.</p> : <span className="studio-shot-status">Drawing…</span>}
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
          {/* Never in the way of Publish: it says what it sees, and the owner decides. */}
          <div className="studio-publish-check" role="status" data-publish-check={Array.isArray(found) ? found.length : found}>
            {found === "looking" ? <p>Checking the pages you changed, on a computer and a phone…</p>
              : found === "failed" ? <p>These pages couldn’t be checked just now. You can still publish.</p>
              : !found.length ? <p><Check size={16} aria-hidden="true" />Your changes are easy to read and don’t slow your website down.</p>
              : <><p><strong>{found.length === 1 ? "One thing to look at" : `${found.length} things to look at`}</strong></p>
                <ul>{found.slice(0, 4).map(p => <li key={p.finding.id}><span>{p.text}</span><SecondaryButton size="sm" onClick={() => onFix(p)}>Show me</SecondaryButton></li>)}</ul>
                {found.length > 4 && <p>And {found.length - 4} more. Fix these first, then press Publish again.</p>}</>}
          </div>
          <ul className="studio-publish-changes" aria-label="What changes" data-publish-count={items.length}>{changeChips(items).map(text => <li key={text}>{text}</li>)}</ul>
          {warning && <p className="studio-dialog-warn" role="status" data-publish-live-check-failed>{warning}</p>}
          {trying && <p className="studio-dialog-warn" role="status" data-publish-trying>Half your shoppers are trying another look. Publishing ends that. <button type="button" className="studio-link-button" onClick={onTry}>See how it’s going</button></p>}
          {products && <div className="studio-publish-sample" data-tone="mint" data-publish-products={products.own}>
            <p>{products.samples && "Shoppers won’t see the samples. "}{products.own ? `${products.own} of your own ${products.own === 1 ? "product is" : "products are"} ready.` : "None of your own products are ready yet."}</p>
            {!products.own && <SecondaryButton onClick={products.add}>Add your first</SecondaryButton>}
          </div>}
          {services && <div className="studio-publish-sample" data-tone="mint" data-publish-services={services.own}>
            <p>{services.samples && `Shoppers won’t see the sample ${services.samples === "people" ? "people" : products ? "services" : "prices or people"}. `}{!services.own ? "None of your own services are ready yet." : services.closed ? `Online booking is off, so your own ${services.own === 1 ? "service stays" : `${services.own} services stay`} hidden too.` : `${services.own} of your own ${services.own === 1 ? "service is" : "services are"} ready.`}</p>
            {!services.own ? <SecondaryButton onClick={services.add}>Add your first</SecondaryButton> : services.closed && <SecondaryButton onClick={services.open}>Open Bookings</SecondaryButton>}
          </div>}
          {sample && <div className="studio-publish-sample" data-publish-samples>
            <p>Still the sample: {sample}.</p>
            <SecondaryButton onClick={onFixSample}>Fix these first</SecondaryButton>
          </div>}
        </>}
      </div>
    </Dialog>
  );
}
