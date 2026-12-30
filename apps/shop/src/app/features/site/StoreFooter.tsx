import { Fragment, type CSSProperties } from "react";
import { Link } from "react-router";
import { Mail } from "lucide-react";
import { shopSocialLinks } from "./socialAccounts";
import { SocialIcon } from "./SocialIcons";
import { POLICY_KEYS, policySlug, policyTitle } from "./policyPages";
import { openCookieSettings } from "../../lib/consent";
import { contentMaxWidth } from "./headerNav";
import { getCopy, shopCopyFallback } from "./storeCopy";
import { shopName, wordmarkWords } from "./shopIdentity";
import { resolveFooterBadges } from "./paymentBadges";
import { paymentIcon } from "./paymentIcons";
import { regionProps } from "./storefrontRegions";
import { sellerWithPlace, soldByWords } from "./sellerLine";
import { GroupedFooterNavigation } from "../../components/GroupedFooterNavigation";
import { FooterMenu } from "../../components/StoreMenu";
import { wordmarkSecondaryStyle, wordmarkTyped } from "../../components/LogoMark";
import { footerBigName, footerDesign, footerDesignCss, footerDrawingCss, footerLinksAlign, footerPhoto, footerPhotoCss, footerSignup, footerSignupLarge, footerStyleCss } from "./footerStyle";
import { footerLinkGroups, namedGroups, pageInFooter } from "./footerNavigation";
import { FOOTER_PLACES_CSS, FOOTER_SPOTS, footerPlaced, footerSpot, type BarPiece, type FooterSpot } from "./footerPlaces";
import { FooterGiantName, FooterHours, footerHoursOn } from "./FooterPieces";
import { FooterShapes } from "./FooterShapes.tsx";
import { footerShape, footerShapeVars, pictureRight } from "./footerShapes";
import { elementScheme } from "./colorSchemes";
import { BackToTop } from "./extras/footer-back-to-top/BackToTop.tsx";
import { FooterCurrency, footerCurrencyOn } from "./extras/footer-currency/FooterCurrency";
import { isBilingual } from "./shopLanguage";
import { LanguageSwitcher } from "../../components/LanguageSwitcher";
import { ResponsiveImage } from "../../components/ResponsiveImage";
import { NewsletterBox } from "./NewsletterBox";
import { drawingIn, footerDrawingSize, ShopDrawing } from "./shopDrawing";

// ──────────────────────────────
// The one storefront footer (Studio 2.0 · 2.1): home, catalog, collections, product, custom pages,
// wishlist, account, tracking and 404. Checkout keeps its own short policy row.
// ──────────────────────────────
export function StoreFooter({ settings, pages }: { settings: any; pages: any[] }) {
  const navPages = (pages || []).filter(pageInFooter);
  const rawDesign = settings?.design || {};
  // Settings › General › Social media: one icon per account that's filled in (Studio decides where and how big).
  const socialLinks = rawDesign.showSocialInFooter !== false ? shopSocialLinks(settings) : [];
  const socialSize = Math.min(28, Math.max(12, Number(rawDesign.footerSocialIconSize) || 14));
  const socialInBrand = rawDesign.footerSocialPlace === "brand";
  const socialLabel = (name: string) => String(getCopy(rawDesign, "footerSocialAria") ?? "").replace("{network}", name) || name;
  const socialIcons = socialLinks.map((l) => <SocialIcon key={l.key} link={l} size={socialSize} label={socialLabel(l.name)} />);
  const d = rawDesign;
  // Unset wordmark words follow Text & labels › Site & sharing › Site name, like the header's (LogoMark).
  const nameWords = wordmarkWords(shopName(d));
  // Who sells (legal protection plan, part 2): always in the bottom bar, so shoppers know the shop is the seller.
  const soldBy = soldByWords(d, "footerSoldBy", sellerWithPlace(settings, shopName(d)));
  const grouped = d.footerNavigationLayout !== "columns";
  const policyKeys = d.hideFooterPolicies === true ? [] : POLICY_KEYS.filter(k => (settings?.policies as any)?.[k]?.trim());
  const fourCol = d?.footerLayout === "4col";
  // "Multi-column footer" off → the columns stack into one.
  const multiColumn = d?.footerColumns !== false;
  // Typography › Logo wordmark font, like the header's logo (LogoMark); empty = the heading font.
  const wordmarkFontFamily = (d?.wordmarkFont || d?.headingFont) ? `'${d.wordmarkFont || d.headingFont}', serif` : undefined;
  // Footer logo picture: "image" (instead of the name) or "both" (above it); empty = the name only, as before.
  const footerLogoMode: string = d.footerLogo === "image" || d.footerLogo === "both" ? d.footerLogo : "";
  const footerLogoSrc: string = footerLogoMode ? String(d.footerLogoUrl || d.logoUrl || "").trim() : "";
  const footerLogoWidth = Math.min(320, Math.max(40, Number(d.footerLogoWidth) || 120));
  const linksAlign = footerLinksAlign(d);
  // The link groups: two automatic ones, or as many as the owner names (Studio › Page › Footer › Links).
  const shape = footerShape(d);
  const groups = grouped || shape || namedGroups(d) || d.hideFooterLinks === true ? footerLinkGroups(settings, pages) : [];
  const hours = footerHoursOn(d);
  const columns = groups.length + (hours ? 1 : 0);
  const groupedGrid = columns > 3 ? "md:grid-cols-[minmax(14rem,1fr)_minmax(0,auto)]" : linksAlign === "spread" ? "md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]"
    : linksAlign === "start" ? "md:grid-cols-[auto_minmax(0,1fr)]" : "md:grid-cols-[minmax(0,1fr)_auto]";
  const groupsLayout = linksAlign === "spread" ? `grid grid-cols-2${columns > 2 ? columns === 3 ? " sm:grid-cols-3" : " sm:grid-cols-4" : ""}`
    : `grid grid-cols-2 sm:flex sm:flex-wrap ${linksAlign === "start" ? "md:justify-self-start" : "md:justify-self-end"}`;
  // The shop's own email; a shop (or a sample starter) without one links to its Contact page instead of showing a
  // made-up address in large type (plan "Starters on par", step 1).
  const email = String(settings?.info?.email || "").trim();
  const footerAbout: string = String((settings?.design?.copy?.footerAbout != null ? getCopy(settings?.design, "footerAbout") : shopCopyFallback(settings, "footerAbout") || getCopy(settings?.design, "footerAbout")) ?? "");
  const footerLocation: string = String(getCopy(d, "footerLocation") ?? "");
  const badges = d?.showPaymentBadges !== false ? resolveFooterBadges(d, settings) : [];
  // Style › Footer & social links › Footer design (frame designs): empty draws the footer as it always has.
  const design = footerDesign(d);
  // The newsletter sign-up in place of the name and about words: always in the Card design, and in any design with
  // Style › Footer › "Newsletter sign-up in the footer" (Warehouse's Pure White Index, 2 December 2026).
  const signupHere = footerSignup(d);
  // The name and about words can be taken out; the column stays while something else sits in it.
  const showNameWords = d.hideFooterBrand !== true;
  // Email and address as a piece of their own under the name (the Contact first design shows them large instead).
  const contactLines = d.footerShowEmail === true && design !== "contact";
  // The Contact first design already shows the address large.
  const showLocation = grouped && design !== "contact" && d.showFooterLocation !== false && (showNameWords || Boolean(footerLocation.trim()));
  const socialHere = socialInBrand && socialIcons.length > 0;
  const showBrand = signupHere || showNameWords || showLocation || (contactLines && Boolean(email)) || socialHere;
  const bigName = <FooterGiantName design={d} name={shopName(d)} style={{ fontFamily: wordmarkFontFamily }} />;
  const photo = footerPhoto(d);
  // A footer with a photo behind it has its picture already: a drawing on top would run through the words.
  // Tiles and "Picture beside" give the photo a place of its own instead.
  const photoInside = shape === "tiles" || shape === "picture";
  const drawing = !photo && !shape && drawingIn(d, "footerDrawing");
  const ownBg = elementScheme(d, "footer") ? "" : String(d?.footerBg || "");
  const smallWords = [getCopy(d, "footerCopyright"), soldBy, d.showCookieBanner !== false ? getCopy(d, "footerCookieSettings") : ""].filter(Boolean).join(" · ");
  // The bottom bar's pieces, each drawn once: in the ordinary bar, or where the owner put them (footerPlaces.ts).
  const smallPrint = (
    <p className={`fm-footer-copy ${footerSignupLarge(d) ? "" : "text-[9px]"} tracking-widest text-white/80 uppercase`}>
      <span data-studio-copy="footerCopyright">{getCopy(settings?.design, "footerCopyright")}</span>
      {soldBy && <>{" · "}<span data-studio-copy="footerSoldBy">{soldBy}</span></>}
      {/* Shoppers can always change their cookie answer (EU/UK and Quebec rules); words in Text & labels › Footer.
          It is set in the copyright line's own small type, so the bottom bar reads as one line. */}
      {d.showCookieBanner !== false && <>{" · "}<button type="button" onClick={openCookieSettings} className="fm-footer-cookie text-[1em] font-[inherit] leading-[inherit] text-white/80 underline-offset-2 hover:text-white hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--rp-focus)]">
        <span data-studio-copy="footerCookieSettings">{getCopy(d, "footerCookieSettings")}</span>
      </button></>}
    </p>
  );
  const payIcons = badges.length > 0 && (
    <div className="fm-footer-pay-icons flex flex-wrap items-center gap-x-4 gap-y-2 min-w-0 text-white/55 select-none" data-studio-target="style:paymentIcons|style:footer" data-studio-label="Payment icons">
      {badges.map((badgeId: string) => {
        const icon = paymentIcon(badgeId, d);
        if (!icon) return null;
        return (
          <div key={badgeId} className="fm-footer-pay-icon opacity-30 hover:opacity-100 transition-opacity duration-300">
            {icon}
          </div>
        );
      })}
    </div>
  );
  const accountIcons = (
    <div className="flex items-center gap-2.5">
      {(!socialInBrand || shape) && socialIcons}
      {/* A shop without an email keeps no envelope that opens an empty message. */}
      {email && <a
        href={`mailto:${email}`}
        aria-label={getCopy(d, "footerEmailAria")}
        className="fm-footer-icon fm-footer-icon-box text-white/55 hover:text-white transition-colors"
      >
        <Mail size={14} aria-hidden="true" />
      </a>}
    </div>
  );
  // Style › Footer & social links › Show “Admin” link; words in Text & labels › Footer.
  const adminLink = d.showFooterAdminLink === true && (
    <Link to="/admin" rel="nofollow" {...regionProps("footerAdmin")} data-studio-target="copy:Footer|style:footer|style:catalogElements" data-studio-label="Footer admin link"
      className="fm-footer-icon text-[9px] uppercase tracking-[0.3em] text-white/55 hover:text-white transition-colors">
      <span data-studio-copy="footerAdmin">{getCopy(d, "footerAdmin")}</span>
    </Link>
  );
  const currency = footerCurrencyOn(d) && <FooterCurrency design={d} />;
  const language = isBilingual(d) && d.hideFooterLanguage !== true && <LanguageSwitcher design={d} footer />;
  const placed = footerPlaced(d);
  const spot = (at: FooterSpot) => {
    const here = (id: BarPiece) => footerSpot(d, id) === at;
    const pieces = [here("small") && <Fragment key="small">{smallPrint}</Fragment>, here("currency") && currency && <Fragment key="currency">{currency}</Fragment>,
      here("language") && language && <Fragment key="language">{language}</Fragment>, here("payment") && payIcons && <Fragment key="payment">{payIcons}</Fragment>,
      here("social") && (email || (!socialInBrand && socialIcons.length > 0)) && <Fragment key="social">{accountIcons}</Fragment>, at === "right" && adminLink && <Fragment key="admin">{adminLink}</Fragment>].filter(Boolean);
    return pieces.length > 0 && <div key={at} className="fm-footer-spot" data-footer-spot={at}>{pieces}</div>;
  };
  // Twice the name in a picture's place reads as a mistake: with a logo picture, that picture is the name.
  const logoPicture = footerLogoSrc && <img loading="lazy" src={footerLogoSrc} alt={getCopy(d, "logoAlt")} decoding="async" style={{ width: footerLogoWidth }} />;
  return (
    <footer {...regionProps("footerPanel")} data-fm-footer=""
      data-studio-target="style:footer|style:catalogElements|copy:Footer" data-studio-label="Footer"
      data-footer-design={design}
      data-footer-shape={shape || undefined}
      data-footer-side={pictureRight(d) ? "right" : undefined}
      data-footer-signup={signupHere && design !== "card" ? "" : undefined}
      data-footer-drawing={drawing ? "" : undefined}
      data-footer-photo={photo && !photoInside ? "" : undefined}
      data-small-print={drawing && d.footerDrawingPlace !== "middle" && smallWords.length > 56 ? "long" : undefined}
      className="border-t-2 border-white/30 bg-black/40"
      style={{ ...(elementScheme(d, "footer") ? { backgroundColor: "var(--bg-color)", color: "var(--text-color)" } : ownBg ? { backgroundColor: ownBg } : {}), ...(shape ? footerShapeVars(d) : {}), ...(photo ? { "--fm-footer-shade": ownBg || "var(--bg-color)" } as CSSProperties : {}) }}
    >
      <style>{footerStyleCss(d) + footerDesignCss(d) + (drawing ? footerDrawingCss(footerDrawingSize(d), d.footerDrawingPlace) : "") + (photo && !photoInside ? footerPhotoCss(photo.shade) : "") + (placed ? FOOTER_PLACES_CSS : "")}</style>
      {/* Style › Footer › Photo behind the footer: decoration, under a shade of the footer's own colour. */}
      {photo && !photoInside && <div className="fm-footer-photo" data-studio-target="style:footer" data-studio-label="Footer photo"><ResponsiveImage src={photo.url} media={d.footerPhotoUrl__media} alt="" loading="lazy" decoding="async" sizes="100vw" /></div>}
      {/* Look › Your drawing › In the footer (features/site/shopDrawing.tsx). */}
      {drawing && <ShopDrawing design={d} className="fm-footer-drawing" style={d.footerTextColor && !elementScheme(d, "footer") ? { color: d.footerTextColor } : undefined} />}
      {/* One padded column: the top band, legal row and bottom bar share the same left/right edge, and the
          divider lines start and end exactly where the text does. */}
      {shape ? <FooterShapes shape={shape} design={d} groups={groups} photo={photo} name={showNameWords ? shopName(d) : ""} logo={showNameWords && footerLogoMode === "image" && logoPicture}
        nameStyle={{ fontFamily: wordmarkFontFamily, ...(d.wordmarkWeight ? { fontWeight: d.wordmarkWeight } : {}) }}
        about={showNameWords ? footerAbout.trim() : ""} place={d.showFooterLocation !== false ? footerLocation.trim() : ""} email={d.footerShowEmail === true ? email : ""} contact={email}
        signup={signupHere && <NewsletterBox design={d} inFooter footerLook />} hours={hours && <FooterHours design={d} headingClass="fm-footer-heading" />}
        laws={policyKeys.length > 0 && <div {...regionProps("footerLegal")} className="fm-fx-laws" data-studio-target="copy:Footer|style:footer|style:catalogElements" data-studio-label="Footer legal links">
          {policyKeys.map(k => <Link key={k} to={"/page/" + policySlug(k)}>{policyTitle(d, k)}</Link>)}</div>}
        smallPrint={smallPrint} bits={<>{accountIcons}{payIcons}{currency}{language}{adminLink}</>} />
      : <div style={{ maxWidth: contentMaxWidth(d) }} className="mx-auto px-6">
      {/* Contact first: the shop's email and where to find it, large, before the links. */}
      {design === "contact" && (
        <div className="fm-footer-contact fm-footer-text text-white" data-two={d.showFooterLocation !== false && footerLocation.trim() ? "" : undefined} data-studio-target="copy:Footer|style:footer" data-studio-label="Footer contact">
          <div className="min-w-0">
            <p className="fm-footer-heading text-white/55 text-[9px] uppercase tracking-[0.3em]"><span data-studio-copy="footerLinkContact">{getCopy(d, "footerLinkContact")}</span></p>
            <p className="fm-footer-contact-big">{email
              ? <a href={`mailto:${email}`}>{email.split("@")[0]}@<wbr />{email.split("@").slice(1).join("@")}</a>
              : <Link to="/page/contact"><span data-studio-copy="footerLinkContact">{getCopy(d, "footerLinkContact")}</span> <span aria-hidden="true">→</span></Link>}</p>
          </div>
          {d.showFooterLocation !== false && footerLocation.trim() && <p className="fm-footer-contact-big"><span data-studio-copy="footerLocation">{footerLocation}</span></p>}
        </div>
      )}
      <div className={`fm-footer-main fm-footer-text grid grid-cols-1 ${!multiColumn || (grouped && (!showBrand || !columns)) ? "" : grouped ? groupedGrid : fourCol ? "md:grid-cols-4" : "md:grid-cols-3"} gap-10 md:gap-x-16 text-[11px] text-white/70`}>
        {/* Col 1: Brand */}
        {showBrand && <div {...regionProps("footerBrand")} className="fm-footer-brand space-y-4 min-w-0 max-w-sm" data-studio-target="copy:Footer|style:logo|style:catalogElements" data-studio-label="Footer brand">
          {/* Style › Footer › Footer logo: a picture instead of (or above) the shop name; blank picture = the header logo */}
          {footerLogoSrc && showNameWords && (
            <img
              loading="lazy"
              src={footerLogoSrc}
              alt={getCopy(d, "logoAlt")}
              decoding="async"
              className="block h-auto object-contain"
              style={{ width: footerLogoWidth, maxWidth: "100%" }}
            />
          )}
          {/* Footer design › Card: the newsletter sign-up takes the place of the name and about words. */}
          {signupHere ? <NewsletterBox design={d} inFooter footerLook={design !== "card"} /> : showNameWords && <>
          {footerLogoSrc && footerLogoMode === "image" ? null : d?.wordmarkStyle === "two-part" ? (
            <p {...wordmarkTyped(d).whole} className="fm-footer-name text-white text-xl" style={{ fontFamily: wordmarkFontFamily, fontWeight: d?.wordmarkWeight ?? 600, letterSpacing: "-0.01em" }}>
              <span {...wordmarkTyped(d).first}>{d.wordmarkPrimary ?? nameWords.first}</span> <span {...wordmarkTyped(d).second} style={wordmarkSecondaryStyle(d)}>{d.wordmarkSecondary ?? nameWords.rest}</span>
            </p>
          ) : (
            <p className="fm-footer-name text-white font-bold tracking-widest text-xs uppercase"><span data-studio-copy="footerWordmark">{getCopy(settings?.design, "footerWordmark")}</span></p>
          )}
          {/* A blank line is hidden (data-empty) so it can't push a centred logo off centre. */}
          <p className="leading-relaxed max-w-xs" data-empty={footerAbout.trim() ? undefined : ""}>
            <span data-studio-copy="footerAbout">{footerAbout}</span>
          </p>
          </>}
          {showLocation && <p data-keep={contactLines ? "" : undefined} data-studio-target="copy:Footer|style:footer" data-studio-label="Footer location" data-empty={footerLocation.trim() ? undefined : ""}><span data-studio-copy="footerLocation">{footerLocation}</span></p>}
          {contactLines && email && <p data-keep="" data-studio-target="copy:Footer|style:footer" data-studio-label="Footer contact"><a href={`mailto:${email}`} className="hover:text-white transition-colors break-words">{email}</a></p>}
          {socialHere && <div className="fm-footer-social flex flex-wrap items-center gap-2.5" data-studio-target="style:footer" data-studio-label="Social media icons">{socialIcons}</div>}
        </div>}

        {grouped ? columns > 0 && <div {...regionProps("footerLinks")} data-studio-target="menus:footer|copy:Footer|style:footer|style:catalogElements" data-studio-label="Footer link groups"
          className={`fm-footer-groups min-w-0 gap-y-0 sm:gap-y-10 ${groupsLayout}`}>
          <GroupedFooterNavigation groups={groups} />
          {hours && <FooterHours design={d} className={groups.length > 1 ? "fm-footer-later mt-8 sm:mt-0" : ""} headingClass="fm-footer-heading text-white/55 text-[9px] uppercase tracking-[0.3em] mb-5" />}
        </div> : <>
        {/* Col 2: Navigation */}
        {namedGroups(d) ? groups.length > 0 && <div className="space-y-8" data-studio-target="menus:footer|copy:Footer|pages" data-studio-label="Footer links">
          {groups.map(g => <div key={g.id} className="space-y-3">
            <p className="fm-footer-heading text-white/55 text-[9px] uppercase tracking-[0.4em] mb-4"><span data-studio-copy={g.copyKey}>{g.heading}</span></p>
            <FooterMenu items={g.items} copyKeys={g.copyKeys} />
          </div>)}
        </div> : d.hideFooterLinks !== true && <div className="space-y-3" data-studio-target="menus:footer|copy:Footer|pages" data-studio-label="Footer links">
          <p className="fm-footer-heading text-white/55 text-[9px] uppercase tracking-[0.4em] mb-4"><span data-studio-copy="footerNavHeading">{getCopy(settings?.design, "footerNavHeading")}</span></p>
          {settings?.design?.menus?.footer?.length > 0 ? (
            <FooterMenu items={settings.design.menus.footer} />
          ) : (
            <>
              <Link to="/" className="block hover:text-white transition-colors"><span data-studio-copy="footerLinkShop">{getCopy(settings?.design, "footerLinkShop")}</span></Link>
              <Link to="/track" className="block hover:text-white transition-colors"><span data-studio-copy="footerLinkTrack">{getCopy(settings?.design, "footerLinkTrack")}</span></Link>
              {settings?.bookingsLive === true && <Link to="/book" className="block hover:text-white transition-colors"><span data-studio-copy="bookTimeFooterLink">{getCopy(settings?.design, "bookTimeFooterLink")}</span></Link>}
              {settings?.eventsLive === true && <Link to="/events" className="block hover:text-white transition-colors"><span data-studio-copy="eventsFooterLink">{getCopy(settings?.design, "eventsFooterLink")}</span></Link>}
              {settings?.classesLive === true && <Link to="/classes" className="block hover:text-white transition-colors"><span data-studio-copy="classesFooterLink">{getCopy(settings?.design, "classesFooterLink")}</span></Link>}
              {settings?.givingLive === true && <Link to="/support" className="block hover:text-white transition-colors"><span data-studio-copy="supportFooterLink">{getCopy(settings?.design, "supportFooterLink")}</span></Link>}
              {settings?.membershipsLive === true && <Link to="/membership" className="block hover:text-white transition-colors"><span data-studio-copy="membershipFooterLink">{getCopy(settings?.design, "membershipFooterLink")}</span></Link>}
              {settings?.rentalsLive === true && <Link to="/rentals" className="block hover:text-white transition-colors"><span data-studio-copy="rentalsFooterLink">{getCopy(settings?.design, "rentalsFooterLink")}</span></Link>}
              {settings?.setsLive === true && <Link to="/sets" className="block hover:text-white transition-colors"><span data-studio-copy="setsFooterLink">{getCopy(settings?.design, "setsFooterLink")}</span></Link>}
              {navPages.map(page => (
                <Link
                  key={page.id}
                  to={`/page/${page.slug}`}
                  className="block hover:text-white transition-colors"
                >
                  {page.title}
                </Link>
              ))}
              {socialLinks.map((s) => <a key={s.key} href={s.url} target="_blank" rel="noopener noreferrer me" className="block hover:text-white transition-colors">{s.name}</a>)}
              {email
                ? <a href={`mailto:${email}`} className="block hover:text-white transition-colors"><span data-studio-copy="footerLinkContact">{getCopy(settings?.design, "footerLinkContact")}</span></a>
                : !navPages.some(page => page.slug === "contact") && <Link to="/page/contact" className="block hover:text-white transition-colors"><span data-studio-copy="footerLinkContact">{getCopy(settings?.design, "footerLinkContact")}</span></Link>}
            </>
          )}
        </div>}

        {/* Col 3: Policies / Info */}
        <div className="space-y-3" data-studio-target="copy:Footer|style:footer" data-studio-label="Footer legal & location">
          {d.showFooterLegalHeading !== false && d.hideFooterPolicies !== true && <p className="fm-footer-heading text-white/55 text-[9px] uppercase tracking-[0.4em] mb-4"><span data-studio-copy="footerLegalHeading">{getCopy(settings?.design, "footerLegalHeading")}</span></p>}
          {policyKeys.map((k) => (
            <p key={k}><Link to={`/page/${policySlug(k)}`} className="hover:text-white transition-colors">{policyTitle(settings?.design, k)}</Link></p>
          ))}
          {!fourCol && d.showFooterLocation !== false && <p className="mt-6"><span data-studio-copy="footerLocation">{getCopy(settings?.design, "footerLocation")}</span></p>}
          {hours && <div className="pt-4"><FooterHours design={d} headingClass="fm-footer-heading text-white/55 text-[9px] uppercase tracking-[0.4em] mb-4" /></div>}
        </div>

        {/* Col 4: Location (4-column layout only) */}
        {fourCol && d.showFooterLocation !== false && (
          <div className="space-y-3" data-studio-target="copy:Footer|style:footer" data-studio-label="Footer location">
            <p className="fm-footer-heading text-white/55 text-[9px] uppercase tracking-[0.4em] mb-4"><span data-studio-copy="footerLocationHeading">{getCopy(settings?.design, "footerLocationHeading")}</span></p>
            <p><span data-studio-copy="footerLocation">{getCopy(settings?.design, "footerLocation")}</span></p>
            {email && <a href={`mailto:${email}`} className="block hover:text-white transition-colors">{email}</a>}
          </div>
        )}
        </>}
      </div>

      {/* No policies written yet → no lone "Legal" heading or empty ruled strip. */}
      {grouped && policyKeys.length > 0 && <div {...regionProps("footerLegal")} className="fm-footer-legal fm-footer-rule fm-footer-text fm-footer-bar border-t border-white/20 flex flex-wrap items-baseline gap-x-6 gap-y-3 text-[11px] text-white/70" data-studio-target="copy:Footer|style:footer|style:catalogElements" data-studio-label="Footer legal links">
        {d.showFooterLegalHeading !== false && <span className="fm-footer-heading text-[9px] uppercase tracking-[0.3em] text-white/55" data-studio-copy="footerLegalHeading">{getCopy(d, "footerLegalHeading")}</span>}
        {policyKeys.map(k => <Link key={k} to={"/page/" + policySlug(k)} className="hover:text-white transition-colors">{policyTitle(d, k)}</Link>)}
      </div>}

      {/* Big name: the shop's name set huge across the bottom (decoration: the name is already in the footer's links). */}
      {footerBigName(d) && d.footerNameLast !== true && bigName}

      {/* Bottom bar: copyright on the left; payment icons, social icons and the Admin link on the right. */}
      <div {...regionProps("footerBottom")} data-studio-target="copy:Footer|style:footer|style:catalogElements" data-studio-label="Footer bottom bar"
        data-footer-places={placed ? "" : undefined}
        className={`fm-footer-rule fm-footer-bar border-t border-white/20 ${placed ? "" : "flex flex-col items-start gap-4 md:flex-row md:items-center md:justify-between"}`}>
        {placed ? FOOTER_SPOTS.map(spot) : <>
          {smallPrint}
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            {/* Style › Footer & social links › Currency picker in the footer (off by default). */}
            {currency}
            {language}
            {payIcons}
            {accountIcons}
            {adminLink}
          </div>
        </>}
      </div>
      {/* Style › Footer › "Big name comes last": under the small print, the last thing on the page. */}
      {footerBigName(d) && d.footerNameLast === true && bigName}
      </div>}
      {/* Style › Footer & social links › Back to top button (off by default); fixed to a bottom corner. */}
      <BackToTop design={d} />
    </footer>
  );
}
