// Small pieces every part of the Apps page draws: an app's logo or letter tile, its status word, and the pictures of its
// three steps. Company logos come only from shared/brand-logos; a company whose logo we may not draw gets its letter.
import { BarChart3, FileSpreadsheet, Mail, MessageCircle, Package, ShoppingBag, Zap, type LucideIcon } from "lucide-react";
import { BrandLogo, isBrandId } from "../../components/brand/BrandLogo";
import { StatusBadge } from "../riso/components";
import type { AppLook, FlowPicture } from "./catalog";
import type { AppState } from "./states";

export function AppLogo({ look, size = 48 }: { look: AppLook; size?: number }) {
  return (
    <span className="ap-logo" style={{ ["--ap-logo" as string]: `${size}px` }} data-ink={"letter" in look ? look.ink : undefined} aria-hidden="true">
      {"brand" in look ? <BrandLogo id={look.brand} size="lg" /> : look.letter}
    </span>
  );
}

/** Another maker's app: its logo when we may show it, else its first letter. */
export const lookOf = (app: { name: string; brand?: string }): AppLook =>
  isBrandId(app.brand) ? { brand: app.brand } : { letter: (app.name.trim()[0] ?? "A").toUpperCase(), ink: "sky" };

export function StateBadge({ state, working = "Connected" }: { state: AppState | undefined; working?: string }) {
  if (state?.status === "working") return <StatusBadge tone="success" glyph={false}>{working}</StatusBadge>;
  if (state?.status === "fix" || state?.status === "choose") return <StatusBadge tone="warning" glyph={false}>Needs you</StatusBadge>;
  return null;
}

const PICTURE: Record<Exclude<FlowPicture, "app">, { icon: LucideIcon; ink: string }> = {
  shopper: { icon: ShoppingBag, ink: "apricot" }, mail: { icon: Mail, ink: "mint" }, parcel: { icon: Package, ink: "sky" },
  chat: { icon: MessageCircle, ink: "mint" }, chart: { icon: BarChart3, ink: "mint" }, sheet: { icon: FileSpreadsheet, ink: "sky" }, bolt: { icon: Zap, ink: "mint" },
};
export function StepPicture({ picture, look }: { picture: FlowPicture; look: AppLook }) {
  if (picture === "app") return <AppLogo look={look} size={44} />;
  const { icon: Icon, ink } = PICTURE[picture];
  return <span className="ap-logo" style={{ ["--ap-logo" as string]: "44px" }} data-ink={ink} aria-hidden="true"><Icon size={21} /></span>;
}
