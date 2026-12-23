import type React from "react";
import { getCopy } from "../features/site/storeCopy";
import { shopName, wordmarkWords } from "../features/site/shopIdentity";
// ──────────────────────────────
// Brand logo (image, tinted image, or wordmark text)
//
// Reads logo styling from the theme design object:
//   - logoUrl    : uploaded logo image
//   - logoTint   : recolor the image with logoColor (best for single-color logos)
//   - logoColor  : color applied to the wordmark text, or the tinted image
//   - logoText   : wordmark text shown when no image is uploaded (empty = the site name)
//   - logoHeight : rendered height in px (clamped 20–64)
// ──────────────────────────────
// Second-word styling shared by the header wordmark and footer brand: an explicit
// colour (wordmarkSecondaryColor) wins; otherwise it is dimmed unless the toggle is off.
export function wordmarkSecondaryStyle(design: any, dim = 0.6): React.CSSProperties | undefined {
  const color = design?.wordmarkSecondaryColor;
  if (color) return { color };
  return design?.wordmarkSecondaryMuted === false ? undefined : { opacity: dim };
}

/**
 * Colour the wordmark turns while it is pointed at, pressed or focused — Studio › Style ›
 * Logo & wordmark › "Wordmark color when pointed at or clicked" (`logoHoverColor`); empty = the
 * site's link hover colour. Emitted by StorefrontOverrides on every storefront surface.
 */
export function logoHoverCss(design: any): string {
  const color = design?.logoHoverColor || "var(--link-hover-color, var(--accent))";
  const on = [":hover", ":active", ":focus-visible"].flatMap((s) => [`a${s} .fm-logo`, `button${s} .fm-logo`]);
  return `.fm-logo,.fm-logo span{transition:color .15s ease,background-color .15s ease;}`
    + `${on.join(",")},${on.map((x) => `${x} span`).join(",")}{color:${color}!important;}`
    + `${on.map((x) => `${x}-tint`).join(",")}{background-color:${color}!important;}`;
}

/** What Studio types in: the whole name while the two words come from the shop's name, else each word by itself. */
export function wordmarkTyped(design?: any): Record<"whole" | "first" | "second", { "data-studio-style-text"?: string }> {
  if ((design?.wordmarkPrimary ?? design?.wordmarkSecondary ?? null) === null) return { whole: { "data-studio-style-text": "wordmarkName" }, first: {}, second: {} };
  return { whole: {}, first: { "data-studio-style-text": "wordmarkPrimary" }, second: { "data-studio-style-text": "wordmarkSecondary" } };
}

export function LogoMark({ design, defaultText }: { design?: any; defaultText?: string }) {
  const height = Math.max(20, Math.min(64, design?.logoHeight ?? 24));
  const logoColor = design?.logoColor;
  // Unset words follow Text & labels › Site & sharing › Site name (plan 1.16).
  const name = shopName(design);
  const text = design?.logoText ?? defaultText ?? name;
  const words = wordmarkWords(name);

  // Two-part wordmark (the site name's first word, then the rest): both words share the same
  // size and (heading) font; the second word can be muted.
  if (design?.wordmarkStyle === "two-part") {
    const size = design?.wordmarkSize ?? 1.75;
    const weight = design?.wordmarkWeight ?? 600;
    const typed = wordmarkTyped(design);
    return (
      <span
        {...typed.whole}
        className="fm-logo flex items-baseline gap-2 whitespace-nowrap normal-case"
        style={{
          ...((design?.wordmarkFont || design?.headingFont) ? { fontFamily: `'${design.wordmarkFont || design.headingFont}', serif` } : {}),
          fontSize: `min(${size}rem, 6vw)`, // shrinks on phones so the header never overflows
          fontWeight: weight,
          letterSpacing: "-0.01em",
          lineHeight: 1,
          ...(logoColor ? { color: logoColor } : {}),
        }}
      >
        <span {...typed.first}>{design?.wordmarkPrimary ?? words.first}</span>{" "}
        <span {...typed.second} className={design?.phoneLogoFirstWord === true ? "fm-logo-rest" : undefined} style={wordmarkSecondaryStyle(design, 0.56)}>
          {design?.wordmarkSecondary ?? words.rest}
        </span>
      </span>
    );
  }

  if (design?.logoUrl) {
    // Recolor (tint) a single-color / transparent logo with the theme's logo color.
    if (design?.logoTint) {
      const maskUrl = `url("${design.logoUrl}")`;
      return (
        <span
          className="fm-logo fm-logo-tint"
          role="img"
          aria-label={getCopy(design, "logoAlt")}
          style={{
            display: "inline-block",
            height,
            backgroundColor: logoColor || "currentColor",
            WebkitMaskImage: maskUrl,
            maskImage: maskUrl,
            WebkitMaskRepeat: "no-repeat",
            maskRepeat: "no-repeat",
            WebkitMaskSize: "contain",
            maskSize: "contain",
            WebkitMaskPosition: "left center",
            maskPosition: "left center",
          }}
        >
          {/* Invisible image sizes the span to the logo's natural aspect ratio */}
          <img src={design.logoUrl} alt="" aria-hidden className="object-contain" style={{ height, opacity: 0 }} />
        </span>
      );
    }
    return <img src={design.logoUrl} alt={getCopy(design, "logoAlt")} className="object-contain" style={{ height }} />;
  }

  // Style › Header › "Only the first word of the name on phones" (Warehouse, 2 December 2026): a long name in a wide
  // font keeps the phone header to one row; the rest of the name is hidden below the phone breakpoint (CSS .fm-logo-rest).
  const short = design?.phoneLogoFirstWord === true ? String(text ?? "").match(/^(\S+)(\s.*)$/s) : null;
  if (short) {
    return <span className="fm-logo" data-studio-style-text="logoText" style={logoColor ? { color: logoColor } : undefined}>{short[1]}<span className="fm-logo-rest">{short[2]}</span></span>;
  }
  return <span className="fm-logo" data-studio-style-text="logoText" style={logoColor ? { color: logoColor } : undefined}>{text}</span>;
}

export default LogoMark;
