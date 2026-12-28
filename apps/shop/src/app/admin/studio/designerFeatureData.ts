// Lazy loader fetching real public data for the open feature page in the designer preview
// (events, classes, giving, memberships, rentals, Pick a set) when that feature is on and live.
// Errors are silently ignored so offline mode and fixtures fall back cleanly to sample data.
import { useEffect, useState } from "react";
import { functionFetch } from "../../lib/functionsBase";
import { adminApi } from "../api";
import type { StudioFeatures } from "./studioFeatures";

export type DesignerFeaturePreviewData = {
  previewEvents?: any;
  previewClasses?: any;
  previewGiving?: any;
  previewMemberships?: any;
  previewRentals?: any;
  previewSets?: any;
};

type FetchSpec = {
  key: keyof DesignerFeaturePreviewData;
  action: string;
  liveFlag: string;
  featureOn: (f: StudioFeatures) => boolean;
};

const PUBLIC_FETCH_BY_TEMPLATE: Record<string, FetchSpec> = {
  eventsPage: { key: "previewEvents", action: "eventsInfo", liveFlag: "eventsLive", featureOn: f => f.states.events === "on" },
  classesPage: { key: "previewClasses", action: "classTimetable", liveFlag: "classesLive", featureOn: f => f.states.classes === "on" },
  supportPage: { key: "previewGiving", action: "givingInfo", liveFlag: "givingLive", featureOn: f => f.states.giving === "on" },
  membershipPage: { key: "previewMemberships", action: "membershipInfo", liveFlag: "membershipsLive", featureOn: f => f.states.memberships === "on" },
  rentalsPage: { key: "previewRentals", action: "rentalsInfo", liveFlag: "rentalsLive", featureOn: f => f.states.rentals === "on" },
};

async function fetchPublicAction(action: string): Promise<any> {
  const response = await functionFetch("validateDiscountCode", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action }),
  });
  if (!response.ok) return null;
  return response.json().catch(() => null);
}

export function useDesignerFeatureData(templateId: string, features: StudioFeatures): DesignerFeaturePreviewData {
  const [data, setData] = useState<DesignerFeaturePreviewData>({});
  const base = templateId.split("~")[0];
  const spec = PUBLIC_FETCH_BY_TEMPLATE[base];
  const isSets = base === "setsPage";
  const shouldFetchPublic = Boolean(spec && !features.beforeShop && spec.featureOn(features) && features.settings?.[spec.liveFlag] === true);
  const shouldFetchSets = Boolean(isSets && !features.beforeShop && features.setsOn && features.settings?.setsLive === true);

  useEffect(() => {
    if (!shouldFetchPublic || !spec) return;
    let gone = false;
    void fetchPublicAction(spec.action)
      .then(answer => {
        if (gone || !answer || typeof answer !== "object" || answer.on !== true) return;
        setData(prev => ({ ...prev, [spec.key]: answer }));
      })
      .catch(() => {});
    return () => { gone = true; };
  }, [shouldFetchPublic, spec]);

  useEffect(() => {
    if (!shouldFetchSets) return;
    let gone = false;
    void adminApi.getDiscounts?.()
      .then((offers: any) => {
        if (gone || !Array.isArray(offers)) return;
        setData(prev => ({ ...prev, previewSets: offers }));
      })
      .catch(() => {});
    return () => { gone = true; };
  }, [shouldFetchSets]);

  return data;
}
