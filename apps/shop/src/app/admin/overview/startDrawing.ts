// "Use a drawing for now" (27 December 2026): a small picture of flat blocks, in Colophon's own hand, that holds a first
// product's place until there is a photo. It is uploaded like any photo, so the shop, its emails and shared links all show
// it, and Change photo on the product takes its place.
type Ink = [ground: string, a: string, b: string, c: string];
/** The tile colours, as they are in daylight: a shopper sees the same picture whatever the owner's admin looks like. */
const INKS: Ink[] = [
  ["#f0c7f9", "#1f1e1b", "#ffffff", "#ffcca2"], ["#b0dcff", "#1f1e1b", "#ffffff", "#a9e8c6"],
  ["#a9e8c6", "#1f1e1b", "#ffffff", "#b0dcff"], ["#ffcca2", "#1f1e1b", "#ffffff", "#f0c7f9"],
];

/** The same name always gets the same drawing (pure). */
export function drawingFor(name: string): { ink: Ink; turn: number } {
  let n = 7;
  for (const ch of name.trim().toLowerCase()) n = (n * 31 + ch.codePointAt(0)!) >>> 0;
  return { ink: INKS[n % INKS.length], turn: (n >>> 4) % 4 };
}

/** The drawing as a picture file; null where the browser can't draw one. */
export async function drawingFile(name: string, size = 1200): Promise<File | null> {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const pen = canvas.getContext("2d");
  if (!pen) return null;
  const { ink: [ground, a, b, c], turn } = drawingFor(name), u = size / 100;
  const box = (fill: string, x: number, y: number, w: number, h: number, r: number) => { pen.fillStyle = fill; pen.beginPath(); pen.roundRect(x * u, y * u, w * u, h * u, r * u); pen.fill(); };
  const dot = (fill: string, x: number, y: number, r: number) => { pen.fillStyle = fill; pen.beginPath(); pen.arc(x * u, y * u, r * u, 0, Math.PI * 2); pen.fill(); };
  pen.fillStyle = ground;
  pen.fillRect(0, 0, size, size);
  pen.translate(size / 2, size / 2); pen.rotate((turn * Math.PI) / 2); pen.translate(-size / 2, -size / 2);
  box(b, 20, 20, 36, 28, 6); box(a, 60, 20, 20, 44, 6); box(c, 20, 52, 18, 28, 6); box(a, 42, 52, 14, 28, 6); box(b, 60, 68, 20, 12, 6);
  dot(a, 38, 34, 8); dot(ground, 70, 34, 5); dot(ground, 29, 66, 5);
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/png"));
  return blob ? new File([blob], "drawing.png", { type: "image/png" }) : null;
}
