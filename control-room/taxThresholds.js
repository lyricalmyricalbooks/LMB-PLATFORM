// Control room tax threshold watch (research/2026-10-29-round-2-gaps.md section 5.2):
// Tracks rolling 12-month platform revenue per Canadian province against registration thresholds.

export const PROVINCIAL_THRESHOLDS_CAD = Object.freeze({
  FEDERAL_GST_HST: 30000,
  QC: 30000,
  BC: 10000,
});

export function evaluateTaxThresholds(revenueByProvince = {}, totalRollingCad = 0) {
  const rows = [
    { key: "FEDERAL_GST_HST", label: "Federal GST/HST (rolling 12 mo)", revenueCad: Number(totalRollingCad) || 0, thresholdCad: PROVINCIAL_THRESHOLDS_CAD.FEDERAL_GST_HST },
    { key: "QC", label: "Quebec QST", revenueCad: Number(revenueByProvince.QC) || 0, thresholdCad: PROVINCIAL_THRESHOLDS_CAD.QC },
    { key: "BC", label: "British Columbia PST", revenueCad: Number(revenueByProvince.BC) || 0, thresholdCad: PROVINCIAL_THRESHOLDS_CAD.BC },
  ];
  return rows.map((r) => {
    const ratio = r.thresholdCad > 0 ? r.revenueCad / r.thresholdCad : 0;
    const status = ratio >= 1 ? "register" : ratio >= 0.7 ? "amber" : "ok";
    return { ...r, percent: Math.round(ratio * 100), status };
  });
}
