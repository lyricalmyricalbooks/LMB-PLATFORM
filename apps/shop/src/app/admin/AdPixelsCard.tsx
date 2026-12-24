import { useEffect, useState } from "react";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "../../lib/firebase";
import { AD_FIELDS, adIdsOf, cleanAdId, type AdCompany, type AdIds } from "../lib/adPixels";
import { SecondaryButton, SectionCard, StatusBadge } from "./riso/components";
import { BrandLogo } from "../components/brand/BrandLogo";
import { CATALOG } from "./apps/catalog";
import { AD_APPS, AD_APP_IDS } from "./apps/appIds";
import "./google.css";

// Settings › Google › Ad tracking: which ad companies hear about sales, each opening its own page under Settings › Apps,
// where its code is pasted (one place to connect, so the two never disagree). The codes are public (shoppers' browsers
// load them, lib/adPixels.ts) and live in settings/website.analytics, one field each, so nothing beside them is touched.
export const adPixelsApi = {
  load: async (): Promise<AdIds> => {
    const snap = await getDoc(doc(db, "settings", "website"));
    return adIdsOf(snap.exists() ? snap.data() : null);
  },
  save: (company: AdCompany, value: string) => setDoc(doc(db, "settings", "website"),
    { analytics: { [AD_FIELDS[company]]: cleanAdId[company](value) } }, { mergeFields: [`analytics.${AD_FIELDS[company]}`] }),
};

export function AdPixelsCard() {
  const [ids, setIds] = useState<AdIds | null | "failed">(null);
  const load = () => { setIds(null); adPixelsApi.load().then(setIds, () => setIds("failed")); };
  useEffect(load, []);
  const ready = ids !== null && ids !== "failed" ? ids : null;
  const on = ready ? AD_APP_IDS.filter((id) => ready[AD_APPS[id]]).length : 0;
  return (
    <SectionCard title="Ad tracking" description="See which ads led to a sale. Only for shoppers who say yes to marketing cookies."
      actions={ready && <span><StatusBadge tone={on ? "success" : "neutral"}>{on ? `${on} on` : "Off"}</StatusBadge></span>}>
      {ids === "failed" ? (
        <p role="alert" className="rp-hint" style={{ margin: 0 }}>Couldn't check which are on. <button type="button" className="rp-link" onClick={load}>Try again</button></p>
      ) : (
        <ul className="ad-rows">
          {CATALOG.filter((app) => app.id in AD_APPS).map((app) => {
            const isOn = !!ready?.[AD_APPS[app.id as keyof typeof AD_APPS]];
            return (
              <li key={app.id}>
                {"brand" in app.look && <BrandLogo id={app.look.brand} size="sm" />}
                <span className="ad-name">{app.name}</span>
                {isOn && <StatusBadge tone="success">On</StatusBadge>}
                <SecondaryButton size="sm" aria-label={`${isOn ? "Change" : "Set up"} ${app.name}`} onClick={() => { window.location.hash = `#settings/apps/${app.id}`; }}>{isOn ? "Change" : "Set up"}</SecondaryButton>
              </li>
            );
          })}
        </ul>
      )}
    </SectionCard>
  );
}
