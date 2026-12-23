// The product page, after the owner lowers a price: "Tell them it's $6 less?" with who saved it and the email they'd get.
// Nothing goes unless they press "Save and tell" (functions/priceDrop.js).
import { useEffect, useState } from "react";
import { emailDefaultsFor, withShopEmailWords } from "../../shared/shopSells";
import { pressName } from "../features/site/shopIdentity";
import { adminApi } from "./api";
import { compilePreviewHtml, DEFAULT_SETTINGS, PreviewFrame, type NotificationSettings } from "./customerEmail";
import { previewProducts } from "./emailPreviewData";
import { openEmailNext } from "./emailMoments";
import { MONEY_SIGN } from "./moneySign";
import { endsText, offText, priceDrop } from "./priceDrop";
import { gapLabel } from "./PriceDropSettings";
import { InitialsStack } from "./riso/board";
import { PrimaryButton, SecondaryButton } from "./riso/components";
import { useShopSells, useShopWords } from "./shopWords";
import "./priceDrop.css";

export type PriceDropPeople = { on: boolean; people: number; initials: string[]; address: boolean; dropPercent: number; everyDays: number };

const money = (n: number) => `${MONEY_SIGN}${n.toFixed(2)}`;

export function PriceDropOffer({ bookId, live, form, busy, onSave }: {
  bookId: string; live: any; form: any; busy: boolean; onSave: (tellFrom: number | null) => void;
}) {
  const w = useShopWords();
  const sells = useShopSells();
  const drop = priceDrop(live, form);
  const asked = !!drop;
  const [who, setWho] = useState<PriceDropPeople | null>(null);
  const [shop, setShop] = useState<{ notes: any; settings: any } | null>(null);

  // Asked once, the first time a price comes down in this editor.
  useEffect(() => {
    if (!asked) return;
    let alive = true;
    adminApi.getPriceDropPeople(bookId).then((found) => { if (alive) setWho(found); }, () => { /* no answer, no offer: saving works as always */ });
    Promise.all([adminApi.getNotificationSettings(), adminApi.getSettings()]).then(([notes, settings]) => { if (alive) setShop({ notes, settings }); }, () => { /* the offer shows without the email */ });
    return () => { alive = false; };
  }, [asked, bookId]);

  if (!drop || !who) return null;
  const change = () => {
    openEmailNext("price_drop", { label: String(form.title || w("Book")), hash: `catalog/book/${bookId}` });
    window.location.hash = "settings/notifications";
  };
  if (!who.on) {
    return <p className="pd-off">Want to tell the people who saved it when a price comes down? <button type="button" onClick={change}>Turn on this email</button></p>;
  }
  if (!who.people || drop.percent < who.dropPercent - 0.001) return null;

  const people = `${who.people} ${who.people === 1 ? "person" : "people"}`;
  const french = shop?.settings?.design?.language === "fr";
  let html = "";
  if (shop) {
    const defaults = emailDefaultsFor(sells, DEFAULT_SETTINGS);
    const data = withShopEmailWords(sells, {
      ...defaults, ...shop.notes, brand: { ...DEFAULT_SETTINGS.brand, ...shop.notes?.brand }, price_drop: { ...defaults.price_drop, ...shop.notes?.price_drop },
    } as NotificationSettings, DEFAULT_SETTINGS);
    const [product] = previewProducts([{ ...form, status: "published" }], () => money(drop.price));
    const name = String(shop.settings?.communications?.fromName || "").trim() || pressName(shop.settings);
    if (product) html = compilePreviewHtml("price_drop", data, null, name, defaults, french ? "fr" : "en", [{ ...product, was: money(drop.was), note: endsText(form, french) }], { price_off: offText(drop.off) });
  }
  return (
    <section className="pd-offer" aria-labelledby="pd-title">
      <div className="pd-ask">
        <p className="pd-who"><InitialsStack names={who.initials} size={40} /><span>{people} saved {w("this book")}</span></p>
        <h3 id="pd-title">Tell them it's {offText(drop.off)} less?</h3>
        {who.address ? (
          <>
            <p className="pd-line">One email each, sent when you save. Only to people who said yes to email and haven't bought it.</p>
            <div className="pd-acts">
              <PrimaryButton onClick={() => onSave(drop.was)} disabled={busy}>Save and tell {people}</PrimaryButton>
              <SecondaryButton onClick={() => onSave(null)} disabled={busy}>Just save</SecondaryButton>
            </div>
          </>
        ) : (
          <>
            <p className="pd-line">These emails have to show your postal address, and the shop doesn't have one yet.</p>
            <div className="pd-acts">
              <PrimaryButton onClick={() => { window.location.hash = "settings/general/address"; }}>Add your address</PrimaryButton>
              <SecondaryButton onClick={() => onSave(null)} disabled={busy}>Just save</SecondaryButton>
            </div>
          </>
        )}
        <p className="pd-rules">Offered for drops of {who.dropPercent}% or more. Each person hears {gapLabel(who.everyDays)} at most. <button type="button" onClick={change}>Change these</button></p>
      </div>
      {html && <div className="pd-mail"><PreviewFrame html={html} title="The email they'd get" /></div>}
    </section>
  );
}
