// Free photos in Studio › Media (plan "Studio to Shopify/Squarespace level", phase 6): public-domain photographs
// (functions/photoSearch.js asks Openverse for CC0 and public domain only), so no credit line is ever needed.
// Adding one brings the picture back through the shop's server and stores it with the library's normal upload.
import { auth } from "../../../lib/firebase";
import { functionFetch } from "../../lib/functionsBase";

export type FreePhoto = { id: string; title: string; thumb: string; width: number; height: number; creator: string; source: string; page: string };
type Transport = (body: Record<string, unknown>) => Promise<{ status: number; data: any }>;
let transport: Transport | null = null;
/** The Studio fixture answers here instead of the shop's server. */
export function setFreePhotoTransport(next: Transport | null) { transport = next; }

async function call(body: Record<string, unknown>): Promise<any> {
  let status: number; let data: any;
  if (transport) ({ status, data } = await transport({ action: "photoSearch", ...body }));
  else {
    const idToken = await auth.currentUser?.getIdToken();
    if (!idToken) throw new Error("Sign in again as the shop administrator.");
    let res: Response;
    try {
      res = await functionFetch("createStripeCheckoutSession", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` }, body: JSON.stringify({ action: "photoSearch", ...body }) });
    } catch { throw new Error("Couldn't reach the shop's server. Check your connection and try again."); }
    status = res.status; data = await res.json().catch(() => ({}));
  }
  if (status !== 200) throw new Error(typeof data?.error === "string" && data.error ? data.error : "The free photo search isn't answering just now. Try again in a minute.");
  return data;
}

export async function searchFreePhotos(words: string, page = 1): Promise<{ photos: FreePhoto[]; more: boolean }> {
  const data = await call({ q: words.trim().slice(0, 100), page });
  return { photos: Array.isArray(data?.photos) ? data.photos : [], more: data?.more === true };
}

/** The full picture as a file, ready for the library's upload (which resizes it). */
export async function fetchFreePhoto(photo: FreePhoto): Promise<File> {
  const data = await call({ op: "fetch", id: photo.id });
  const bin = atob(String(data?.data || ""));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  if (!bytes.length) throw new Error("That photo couldn't be fetched. Try another one.");
  return new File([bytes], String(data.name || "photo.jpg"), { type: String(data.type || "image/jpeg") });
}

/** A photo's description to start from: its title, when it says more than a file name would. */
export function freePhotoAlt(photo: FreePhoto): string {
  const t = photo.title.trim();
  return t && !/^(img|dsc|photo|image)[\s_-]*\d*$/i.test(t) ? t.slice(0, 120) : "";
}

/** One of the shop's own library pictures, brought through the shop's server for the photo editor (photoEdit.ts). */
export async function fetchLibraryPicture(path: string): Promise<File> {
  const data = await call({ op: "library", path });
  const bin = atob(String(data?.data || ""));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  if (!bytes.length) throw new Error("That picture couldn't be opened. Try again.");
  return new File([bytes], "picture", { type: String(data.type || "image/webp") });
}
