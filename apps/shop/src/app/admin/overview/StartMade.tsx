import { HOME_SIGN } from "../moneySign";
import { TileArt } from "../riso/tileArt";
import { PrimaryButton } from "../riso/components";
import { useFocusOnce } from "./shareShop";
import "./startHome.css";

/** What was just added, for its own moment. */
export type Made = { kind: "product" | "service"; id: string; name: string; price: number; photo?: string; minutes?: number; drawing?: boolean };

/** "Speckled mug is in your shop" (27 December 2026): it worked, and what they might do next. */
export function StartMade({ made, onHome, onAnother, onChange, onList }: { made: Made; onHome: () => void; onAnother: () => void; onChange: () => void; onList: () => void }) {
  const heading = useFocusOnce();
  const price = made.price > 0 ? `${HOME_SIGN}${Number.isInteger(made.price) ? made.price : made.price.toFixed(2)}` : made.kind === "service" ? "Free" : "";
  const length = made.minutes ? (made.minutes % 60 ? `${made.minutes} minutes` : made.minutes === 60 ? "1 hour" : `${made.minutes / 60} hours`) : "";
  return (
    <div className="rp-start-made" data-start-made={made.kind}>
      <figure data-tone={made.photo ? undefined : "lilac"}>
        {made.photo ? <img src={made.photo} alt="" referrerPolicy="no-referrer" /> : <TileArt name={made.kind === "service" ? "calendar" : "bag"} />}
        <figcaption><strong>{made.name}</strong><span>{[price, length].filter(Boolean).join(", ")}</span></figcaption>
      </figure>
      <div>
        <h1 className="rp-setup-h1" tabIndex={-1} ref={heading}>{made.name} is in your shop</h1>
        <p>{made.drawing ? "The drawing stays until you add your own photo." : "Only you can see it until you open."}</p>
        <PrimaryButton onClick={onHome}>Go to Home</PrimaryButton>
        <p className="rp-start-links">
          <button type="button" onClick={onAnother}>Add another</button>
          <button type="button" onClick={onChange}>Change this one</button>
          <button type="button" onClick={onList}>Bring a list</button>
        </p>
      </div>
    </div>
  );
}
