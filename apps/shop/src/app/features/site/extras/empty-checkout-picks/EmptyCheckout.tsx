// Checkout with nothing in the bag: the shop's own header, heading and button, then a few products to start with
// (Julian's pick, 26 December 2026). CSS `.fm-empty*` (styles/page-parts.css). Display only: nothing is added or priced here.
import { Link } from "react-router";
import { catalogUnitPrice } from "../../../../CartContext";
import { useCurrency } from "../../../../CurrencyContext";
import { productHref } from "../../../../lib/productHref";
import { quickAddChoice } from "../../buyable";
import { notFoundPicks } from "../not-found-picks/pickRules";
import { pickPhoto } from "../../constants";
import { pickShape } from "../../imageAspect";
import { StoreChrome } from "../../StoreChrome";
import { getCopy } from "../../storeCopy";
import { regionProps } from "../../storefrontRegions";
import { StorefrontThemeStyle } from "../../StorefrontThemeStyle";
import { useSiteData } from "../../useSiteData";

export default function EmptyCheckout({ design }: { design: any }) {
  const { books } = useSiteData();
  const { formatPrice } = useCurrency();
  const picks: any[] = design?.checkoutEmptyProducts === false ? [] : notFoundPicks(books as any[]);
  const line = getCopy(design, "coEmptyEyebrow");
  return (
    <StoreChrome surface="bagPage">
      <main data-fm-store data-fm-checkout data-studio-target="copy:Checkout|style:checkout" data-studio-label="Checkout" className="fm-empty" data-alone={picks.length ? undefined : ""} data-whole={design?.catalogImageFit === "contain" && design?.checkoutLook ? "" : undefined}
        style={{ color: "var(--text-color)", background: "var(--bg-color)", "--pick-ratio": pickShape(design) } as any}>
        <StorefrontThemeStyle design={design} />
        <div {...regionProps("checkoutEmpty")} className="fm-empty-words">
          <h1 className="fm-half-title">{getCopy(design, "coEmptyTitle")}</h1>
          {line && <p>{line}</p>}
          <Link to="/collections/all" className="fm-page-btn">{getCopy(design, "coEmptyButton")}</Link>
        </div>
        {picks.length > 0 && (
          <section {...regionProps("checkoutEmptyPicks")} className="fm-empty-picks" aria-labelledby="fm-empty-picks">
            <h2 id="fm-empty-picks" className="fm-names-head">{getCopy(design, "coEmptyPicksHeading")}</h2>
            <ul>
              {picks.map(book => (
                <li key={book.id}>
                  <Link to={productHref(book.slug)}>
                    <span className="fm-empty-photo"><img loading="lazy" decoding="async" src={pickPhoto(design, book, 640)} alt="" /></span>
                    <span className="fm-empty-line"><span>{book.title}</span><span translate="no">{formatPrice(catalogUnitPrice(book, quickAddChoice(book).variant))}</span></span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </StoreChrome>
  );
}
