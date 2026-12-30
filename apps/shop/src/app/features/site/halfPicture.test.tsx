// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import { CurrencyProvider } from "../../CurrencyContext";
import { HalfListSection, HalfPicture } from "./Halves";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const mug = { id: "mug", title: "Mug", photos: [{ url: "/mug.jpg" }] }, jug = { id: "jug", title: "Jug", photos: [{ url: "/jug.jpg" }] };

it("the large picture follows the rows, also when the list was empty at first", async () => {
  const host = document.body.appendChild(document.createElement("div")), root = createRoot(host);
  const page = (products: any[]) => act(async () => root.render(<section><HalfPicture products={products} design={{}} />{products.map((p, i) => <a key={p.id} href="/" data-half-at={i}>{p.title}</a>)}</section>));
  await page([]);
  await page([mug, jug]);
  expect(host.querySelector("img")?.getAttribute("src")).toContain("mug");
  await act(async () => { host.querySelectorAll("a")[1].dispatchEvent(new Event("pointerover", { bubbles: true })); });
  expect(host.querySelector("img")?.getAttribute("src")).toContain("jug");
  await act(async () => root.unmount());
});

it("says a category once: as the title, or beside each name", async () => {
  const host = document.body.appendChild(document.createElement("div")), root = createRoot(host);
  const products = [mug, jug].map((p) => ({ ...p, slug: p.id, categories: ["Kitchen"], retailPrice: 20 }));
  const page = (title: string) => act(async () => root.render(<CurrencyProvider><HalfListSection settings={{ title }} products={products} design={{}} hrefOf={() => "/"} onOpen={() => {}} viewLabel={(t) => t} headStyle={{}} background={{}} spacing={{}} attrsOf={() => ({})} /></CurrencyProvider>));
  const said = () => host.textContent!.split("Kitchen").length - 1;
  await page("Everything");
  expect(said()).toBe(2);
  await page("Kitchen");
  expect(said()).toBe(1);
  await act(async () => root.unmount());
});
