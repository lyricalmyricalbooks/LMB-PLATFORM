import { Link } from "react-router";
import { useCurrency } from "../../../CurrencyContext";
import { productHref } from "../../../lib/productHref";
import { displayPrice } from "../displayPrice";
import { getCopy } from "../storeCopy";
import { regionProps } from "../storefrontRegions";
import { ACCOUNT_PATHS } from "./accountRules";
import { AccountPhoto } from "./AccountPhoto";

/** Products as photos, four across. */
function ProductCards({ design, items }: { design: any; items: any[] }) {
  const { formatBookPrice } = useCurrency();
  return (
    <ul className="fm-acct-cards fm-acct-four">
      {items.map((book) => (
        <li key={book.id}>
          <Link to={productHref(book.slug || book.id)}>
            <AccountPhoto design={design} book={book} sizes="(max-width: 767px) 50vw, 300px" />
            <span className="fm-acct-line"><span className="fm-acct-name">{book.title}</span>{displayPrice(book) > 0 && <span className="fm-acct-soft" translate="no">{formatBookPrice(book)}</span>}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Things that go with what they bought (accountHome.ts `accountSuggestions`). */
export function Suggestions({ design, items }: { design: any; items: any[] }) {
  if (items.length < 2) return null;
  return (
    <section {...regionProps("accountSuggest")} aria-labelledby="fm-acct-suggest" className="fm-acct-sec">
      <div className="fm-acct-bar"><h2 id="fm-acct-suggest" className="fm-acct-h2">{getCopy(design, "accountSuggest")}</h2></div>
      <ProductCards design={design} items={items} />
    </section>
  );
}

/** What the customer hearted: four on the account's first page, all of them under Saved. */
export function SavedItems({ design, items, limit }: { design: any; items: any[]; limit?: number }) {
  const cards = <ProductCards design={design} items={limit ? items.slice(0, limit) : items} />;
  if (!limit) {
    return (
      <section {...regionProps("accountSaved")} className="fm-acct-sec">
        {items.length ? cards : (
          <div className="fm-acct-empty">
            <p className="fm-acct-soft">{getCopy(design, "accountSavedEmpty")}</p>
            <Link to="/" className="fm-track-btn">{getCopy(design, "accountBackToStore")}</Link>
          </div>
        )}
      </section>
    );
  }
  if (!items.length) return null;
  return (
    <section {...regionProps("accountSaved")} aria-labelledby="fm-acct-saved" className="fm-acct-sec">
      <div className="fm-acct-bar">
        <h2 id="fm-acct-saved" className="fm-acct-h2">{getCopy(design, "accountWishlist")}</h2>
        {items.length > limit && <Link to={ACCOUNT_PATHS.saved} className="fm-acct-u">{getCopy(design, "accountSeeAllCount", { count: items.length })}</Link>}
      </div>
      {cards}
    </section>
  );
}
