// After a move: the photo or price a product still needs, and putting everything on sale in a shop that is already open.
import { adminApi } from "../api";
import { runPool } from "../aiWriter";
import { uploadBookPhoto } from "../bookPhotoUpload";
import { changeMove, getMove } from "./runMove";
import type { MadeProduct } from "./moveTypes";

/** What a brought-over product still needs before it can be sold. */
export const gapsOf = (list: MadeProduct[]) => list.filter((p) => !p.failed && (p.noPhoto || p.noPrice));

function mark(id: string, patch: Partial<MadeProduct>) {
  const move = getMove();
  if (!move) return;
  changeMove({ made: { ...move.made, products: move.made.products.map((p) => (p.id === id ? { ...p, ...patch } : p)) } }, true);
}

async function change(product: MadeProduct, patch: (live: any) => Record<string, any>, fixed: Partial<MadeProduct>) {
  const live: any = await adminApi.getBook(product.id);
  if (!live) { mark(product.id, { failed: true }); throw new Error("It isn't in your shop any more."); }
  const after = { ...product, ...fixed };
  // Nothing missing any more: it goes on sale, unless the old shop hid it or this shop is open and the owner hasn't said so.
  // One Colophon took off the website stays off (src/shared/takenDown.ts).
  const ready = !after.noPhoto && !after.noPrice && !after.hidden && !getMove()?.open && !(await adminApi.takenDown())[product.id];
  await adminApi.updateBook(product.id, { title: live.title, ...patch(live), ...(ready ? { status: "published" } : {}) }, live, { quiet: true });
  mark(product.id, fixed);
}

export async function addPhotos(product: MadeProduct, files: File[]): Promise<void> {
  const uploaded: any[] = [];
  for (const f of files.slice(0, 12)) uploaded.push(await uploadBookPhoto(f));
  await change(product, (live) => {
    const photos = [...(Array.isArray(live.photos) ? live.photos : []), ...uploaded];
    return { photos, coverImage: live.coverImage || photos[0].url };
  }, { noPhoto: false, photo: uploaded[0].url });
}

export async function setPrice(product: MadeProduct, price: number): Promise<void> {
  await change(product, (live) => ({
    retailPrice: price,
    ...(Array.isArray(live.variants) && live.variants.length ? { variants: live.variants.map((v: any) => (Number(v.price) > 0 ? v : { ...v, price })) } : {}),
  }), { price, noPrice: false });
}

/** For a shop that was open already: everything with nothing missing goes on sale, and its pages and posts go up. */
export async function putOnSale(onStep: (done: number, of: number) => void): Promise<number> {
  const move = getMove();
  if (!move) return 0;
  const down = await adminApi.takenDown();
  const products = move.made.products.filter((p) => !p.failed && !p.noPhoto && !p.noPrice && !p.hidden && !down[p.id]);
  const [pages, posts] = await Promise.all([move.made.pages.length ? adminApi.getPages() : [], move.made.posts.length ? adminApi.getPosts() : []]);
  const work: (() => Promise<unknown>)[] = [
    ...products.map((p) => async () => { const live: any = await adminApi.getBook(p.id); if (live && live.status !== "published") await adminApi.updateBook(p.id, { title: live.title, status: "published" }, live, { quiet: true }); }),
    ...(pages as any[]).filter((p) => move.made.pages.includes(p.id) && p.status === "draft").map((p) => () => adminApi.updatePage(p.id, { title: p.title, slug: p.slug, status: "published" })),
    ...(posts as any[]).filter((p) => move.made.posts.includes(p.id) && p.status === "draft").map((p) => () => adminApi.updatePost(p.id, { ...p, status: "published" })),
  ];
  let done = 0;
  onStep(0, work.length);
  const { failed } = await runPool(work, 4, async (run) => { await run(); onStep(++done, work.length); });
  if (!failed) changeMove({ open: false }, true);
  return failed;
}
