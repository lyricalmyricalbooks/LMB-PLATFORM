// A photo or PDF for a customer's bank: banks read JPEG, PNG and PDF only, 4.5 MB in all, so photos are made smaller.
import { fitWithin } from "../prepareImage";

const KEEP = 900_000, MOST = 4_500_000, EDGE = 2000;
export class ProofFileProblem extends Error {}

const base64 = (blob: Blob) => new Promise<string>((ok, no) => {
  const reader = new FileReader();
  reader.onload = () => ok(String(reader.result).split(",")[1] || "");
  reader.onerror = () => no(new ProofFileProblem("That file couldn't be read. Try another."));
  reader.readAsDataURL(blob);
});

export async function readProofFile(file: File): Promise<{ name: string; data: string }> {
  if (file.type === "application/pdf") {
    if (file.size > MOST) throw new ProofFileProblem("That PDF is over 4.5 MB. Send only the pages that matter.");
    return { name: file.name, data: await base64(file) };
  }
  if (["image/jpeg", "image/png"].includes(file.type) && file.size <= KEEP) return { name: file.name, data: await base64(file) };
  let picture: ImageBitmap;
  try { picture = await createImageBitmap(file); } catch { throw new ProofFileProblem("Choose a photo or a PDF."); }
  const { width, height } = fitWithin(picture.width, picture.height, EDGE);
  const canvas = Object.assign(document.createElement("canvas"), { width, height });
  const ctx = canvas.getContext("2d")!;
  // A see-through picture would turn black as a JPEG.
  ctx.fillStyle = "white"; ctx.fillRect(0, 0, width, height);
  ctx.drawImage(picture, 0, 0, width, height); picture.close();
  const small = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/jpeg", 0.85));
  if (!small) throw new ProofFileProblem("That photo couldn't be read. Try another.");
  return { name: file.name, data: await base64(small) };
}
