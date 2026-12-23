// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { monthBought, photoReviews, samplePhotoReviews, shownPhotos } from "./reviewPhotos";

const sent = vi.hoisted(() => ({ photos: vi.fn(async () => {}), plain: vi.fn(async () => {}) }));
vi.mock("../../lib/reviews", () => ({ reviewsApi: { createWithPhotos: sent.photos, create: sent.plain } }));
import { PhotoReviewForm, ReviewPhotosBand } from "./ReviewPhotos.tsx";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const review = (id: string, more: any = {}) => ({ id, bookId: "b", authorName: id, rating: 5, body: `Words by ${id}`, status: "approved", createdAt: "2026-12-01", photos: [{ src: `https://x.example/${id}.webp` }], ...more }) as any;

describe("which photos show", () => {
  it("shows only photos the owner opened, from real addresses, three at most", () => {
    expect(shownPhotos({})).toEqual([]);
    expect(shownPhotos({ photos: [{ src: "javascript:alert(1)" }, { src: "review-photos/a/1" }] })).toEqual([]);
    expect(shownPhotos(review("a", { photos: Array(5).fill({ src: "https://x.example/1" }) }))).toHaveLength(3);
  });

  it("puts a pinned review first, then the best rated, then the newest", () => {
    const list = [review("old"), review("low", { rating: 3 }), review("new", { createdAt: "2026-12-09" }), review("pin", { rating: 4, featured: true }), review("bare", { photos: undefined, heldPhotos: [{ path: "x" }] })];
    expect(photoReviews(list).map((r) => r.id)).toEqual(["pin", "new", "old"]);
  });

  it("names the month, with the year once it is a while ago", () => {
    const now = new Date("2026-12-23T12:00:00Z");
    expect(monthBought("2026-03", "en-CA", now)).toBe("March");
    expect(monthBought("2025-12", "en-CA", now)).toBe("December 2025");
    expect(monthBought("soon", "en-CA", now)).toBe("");
  });

  it("has no samples without a product photo", () => {
    expect(samplePhotoReviews("")).toEqual([]);
  });
});

describe("on the product page", () => {
  let host: HTMLDivElement, root: ReturnType<typeof createRoot>;
  beforeEach(() => { host = document.body.appendChild(document.createElement("div")); root = createRoot(host); sent.photos.mockClear(); sent.plain.mockClear(); });
  afterEach(() => { act(() => root.unmount()); host.remove(); vi.unstubAllGlobals(); });

  it("shows nothing until a review has a photo", () => {
    act(() => root.render(<ReviewPhotosBand reviews={[review("a", { photos: undefined })]} title="Low Tide" summary={{ count: 1, average: 5 }} settings={{ reviewPhotos: true }} onWrite={() => {}} />));
    expect(host.innerHTML).toBe("");
  });

  it("says who bought it only when that is known", () => {
    act(() => root.render(<ReviewPhotosBand reviews={[review("Priya", { boughtMonth: "2020-03" }), review("Sam")]} title="Low Tide" summary={{ count: 26, average: 4.82 }} settings={{}} onWrite={() => {}} />));
    expect(host.textContent).toContain("4.8 from 26 reviews of Low Tide");
    expect([...host.querySelectorAll(".fm-rph-by")].map((p) => p.textContent)).toEqual(["Priya bought this in March 2020", "Sam"]);
  });

  const type = (id: string, value: string) => act(() => {
    const el = host.querySelector<HTMLInputElement>(`#${id}`)!;
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), "value")!.set!.call(el, value);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
  const submit = () => act(async () => { host.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })); });

  it("sends a review without photos the usual way", async () => {
    act(() => root.render(<PhotoReviewForm bookId="b1" title="Low Tide" design={{}} />));
    await submit();
    expect(host.querySelector("[role=alert]")).toBeTruthy();
    type("review-words", "Lovely"); type("review-name", "Priya");
    await submit();
    expect(sent.plain).toHaveBeenCalledWith({ bookId: "b1", authorName: "Priya", email: "", rating: 5, title: "", body: "Lovely" });
    expect(sent.photos).not.toHaveBeenCalled();
    expect(host.querySelector("[role=status]")).toBeTruthy();
  });

  it("keeps the words when a photo can't be opened", async () => {
    vi.stubGlobal("createImageBitmap", async () => { throw new Error("no"); });
    act(() => root.render(<PhotoReviewForm bookId="b1" title="Low Tide" design={{}} />));
    type("review-words", "Lovely");
    const input = host.querySelector<HTMLInputElement>("input[type=file]")!;
    Object.defineProperty(input, "files", { value: [new File(["x"], "a.jpg", { type: "image/jpeg" })] });
    await act(async () => { input.dispatchEvent(new Event("change", { bubbles: true })); });
    expect(host.querySelector("[role=alert]")?.textContent).toContain("can't be used");
    expect(host.querySelector<HTMLTextAreaElement>("#review-words")!.value).toBe("Lovely");
  });
});
