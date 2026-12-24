import type { CSSProperties } from "react";
import { regionProps } from "./storefrontRegions";
import { useWelcomeOffer, welcomeLine } from "./welcomeOffer";

/** The welcome offer under a sign-up box's heading: "10% off your first order". Nothing when the shop has none. */
export function WelcomeLine({ design, style }: { design?: any; style?: CSSProperties }) {
  const offer = useWelcomeOffer();
  if (!offer) return null;
  return <p {...regionProps("newsletterOffer")} className="text-base font-bold leading-snug" style={style}>{welcomeLine(design, offer)}</p>;
}
