// "The website over time" on a shop's page: one picture for each design the shop's website has had, newest first. Picking
// one shows it large at the top of the page, on a computer and on a phone (sitePictures.js).
import { ownerOf } from "../todo.js";
import { shopPicture } from "../shopPicture.js";

/** What changed between one picture and the one before it. */
export function changeWords(picture, before) {
  if (!before) return "The first one kept";
  const [a, b] = [picture.website, before.website];
  if (a?.starter && b?.starter && a.starter !== b.starter) return "Changed its website";
  if (a?.style && b?.style && a.style !== b.style) return "New colours";
  return "New front page";
}

const dayOf = (at) => new Date(at).toLocaleDateString("en", { day: "numeric", month: "long" });

/** The row of pictures. `onPick(picture, isNow)` shows one at the top; the newest is picked to begin with. */
export function renderWebsitePast({ el, name, past, onPick }) {
  if (!past.length) return [el("p", { className: "rp-hint", textContent: "Its first picture is taken the next time its website changes." })];
  const buttons = past.map((picture, i) => {
    const button = el("button", { type: "button", ariaPressed: String(i === 0) },
      picture.src ? el("span", { className: "cr-shot" }, el("img", { src: picture.src, alt: "", loading: "lazy" })) : shopPicture({ name, website: picture.website, drawn: true }),
      el("b", { textContent: i === 0 ? "Now" : dayOf(picture.at) }),
      el("small", { textContent: i === 0 && past.length > 1 ? `Since ${dayOf(picture.at)}` : changeWords(picture, past[i + 1]) }));
    button.addEventListener("click", () => {
      for (const b of buttons) b.ariaPressed = String(b === button);
      onPick(picture, i === 0);
    });
    return button;
  });
  return [el("div", { className: "cr-past", role: "group", ariaLabel: "The website over time" }, ...buttons)];
}

/** The large picture at the top: the website on a computer, with the phone standing in front of it. */
export function largePicture({ el, name, found, website, off = false, caption = "" }) {
  const real = found?.home;
  const box = real ? el("div", { className: `cr-shot cr-shot-head${off ? " cr-shot-off" : ""}` }, el("img", { src: found.home, alt: `${ownerOf(name)} website` })) : shopPicture({ name, website, off, size: "head", drawn: Boolean(caption) });
  return el("div", { className: "cr-shop-look" }, box,
    real && found.phone ? el("div", { className: "cr-shop-phone", ariaHidden: "true" }, el("img", { src: found.phone, alt: "" })) : null,
    caption ? el("p", { className: "cr-shop-then", textContent: caption }) : null);
}
