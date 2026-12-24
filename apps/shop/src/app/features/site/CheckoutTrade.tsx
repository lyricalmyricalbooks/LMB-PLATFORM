// A trade account at checkout: whose prices these are and the number they give the order, or how much more the order needs.
import { Link } from "react-router";
import { ACCOUNT_PATHS } from "./account/accountRules";
import { regionProps } from "./storefrontRegions";

type Copy = (key: string, vars?: Record<string, string | number>) => string;

export function CheckoutTrade({ c, name, minimum, short, number, setNumber, formatPrice, disabled }: {
  c: Copy; name: string; minimum: number; short: number; number: string; setNumber: (value: string) => void; formatPrice: (n: number) => string; disabled: boolean;
}) {
  return (
    <section {...regionProps("checkoutTrade")} className="fm-co-section">
      <p style={{ margin: 0 }} role="status">
        {name && <strong>{name}<br /></strong>}
        {short > 0 ? <>{c("coTradeShort", { price: formatPrice(minimum), more: formatPrice(short) })} <Link to={ACCOUNT_PATHS.trade} className="underline underline-offset-4">{c("coTradeBack")}</Link></> : c("coTradeOn")}
      </p>
      {short === 0 && (
        <div className="fm-co-field">
          <label htmlFor="checkout-trade-number" className="fm-co-label fm-co-mono">{c("coTradeNumber")}</label>
          <input id="checkout-trade-number" className="fm-co-input" autoComplete="off" maxLength={40} value={number} disabled={disabled} onChange={(e) => setNumber(e.target.value)} />
        </div>
      )}
    </section>
  );
}
