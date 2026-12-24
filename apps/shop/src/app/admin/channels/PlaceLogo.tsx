// A place's logo, or a plain tile for a company that lets nobody show its mark (Amazon: shared/brand-logos/README.md).
import { Package } from "lucide-react";
import { BrandLogo, type BrandId, type BrandLogoSize } from "../../components/brand/BrandLogo";

const GLYPH: Record<BrandLogoSize, number> = { sm: 14, md: 20, lg: 26 };
export function PlaceLogo({ id, size = "md" }: { id?: BrandId; size?: BrandLogoSize }) {
  return id ? <BrandLogo id={id} size={size} /> : <span className={`brand-logo brand-logo--${size} ch-plain`} aria-hidden="true"><Package size={GLYPH[size]} strokeWidth={1.75} /></span>;
}
