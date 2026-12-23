// A product filled in from photos (three AI features plan, feature 1): what the helper read, as the product page's
// starting values and the list of things for the owner to check. Nothing is saved here.
import { PRODUCT_TYPES_FOR_AI, typeById, typeStart } from "./productKindsForAi";
import { withFact } from "../typeFacts";
import { withAiWords } from "../../../shared/aiWords";

export const MAX_PHOTOS = 4;

/** What the owner is asked to look at on the product page, in their words. */
export type PhotoReview = { photos: number; check: { label: string; why: string; field: string }[]; missing: { label: string; field: string }[] };
export type PhotoRead = { title: string; typeId: string; description: string; metaTitle?: string; metaDescription?: string; alts?: string[]; facts?: { key: string; value: string; sure: boolean; why?: string }[] };
export { PRODUCT_TYPES_FOR_AI };

export function photoStart(read: PhotoRead, urls: string[]): { prefill: Record<string, any>; review: PhotoReview } {
  const type = typeById(read.typeId);
  let form: Record<string, any> = {
    ...(type ? typeStart(type) : {}), title: read.title, description: read.description, metaTitle: read.metaTitle || "", metaDescription: read.metaDescription || "",
    aiWords: withAiWords(null, read),
    photos: urls.map((url, i) => ({ id: `ph${i}`, url, altText: read.alts?.[i] || "" })),
  };
  const check: PhotoReview["check"] = [];
  const missing: PhotoReview["missing"] = [{ label: "Price", field: "retailPrice" }, { label: "Stock", field: "stockLevel" }];
  for (const fact of type?.facts ?? []) {
    const seen = read.facts?.find((f) => f.key === fact.key && f.value.trim());
    if (!seen) { missing.push({ label: fact.label, field: `fact-${fact.key}` }); continue; }
    form = { ...form, ...withFact(form, fact, seen.value) };
    if (!seen.sure) check.push({ label: fact.label, why: seen.why || `Looks like ${seen.value.toLowerCase()}`, field: `fact-${fact.key}` });
  }
  return { prefill: form, review: { photos: urls.length, check, missing } };
}

/** A picture small enough to send to the helper (1280 px at most), as base64. */
export async function smallImage(file: File): Promise<{ imageType: string; imageData: string }> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale); canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return { imageType: "image/jpeg", imageData: canvas.toDataURL("image/jpeg", 0.85).split(",")[1] };
}

export async function fileData(file: File): Promise<{ fileType: string; fileData: string }> {
  if (file.type !== "application/pdf") { const image = await smallImage(file); return { fileType: image.imageType, fileData: image.imageData }; }
  const url = await new Promise<string>((done, fail) => { const r = new FileReader(); r.onload = () => done(String(r.result)); r.onerror = () => fail(new Error("That file couldn't be read.")); r.readAsDataURL(file); });
  return { fileType: file.type, fileData: url.split(",")[1] };
}
