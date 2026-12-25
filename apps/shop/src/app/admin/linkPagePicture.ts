// The picture for a Story that points people at the link page (ShareLinkPage.tsx): 1080 by 1920, in the website's own
// colours and fonts, drawn in this browser. Instagram and TikTok cover the top and bottom of a Story with their own
// buttons, so the words stay between, with room under them for the Link sticker.
import { googleFontHref } from "../features/site/fonts";

const W = 1080, H = 1920, SIDE = 84, PHOTO = 1090;
export type StoryLook = { back: string; ink: string; heading: string; body: string };

export const storyLook = (design: any): StoryLook => ({
  back: String(design?.backgroundColor || "#000000"), ink: String(design?.textColor || "#ffffff"),
  heading: String(design?.headingFont || design?.font || design?.bodyFont || ""), body: String(design?.font || design?.bodyFont || ""),
});

/** Words broken into lines no wider than `most`. `width` measures one line. */
export function storyLines(words: string, most: number, width: (line: string) => number, limit = 3): string[] {
  const lines: string[] = [];
  for (const word of words.trim().split(/\s+/)) {
    const next = lines.length ? `${lines[lines.length - 1]} ${word}` : word;
    if (lines.length && width(next) <= most) lines[lines.length - 1] = next; else lines.push(word);
  }
  if (lines.length <= limit) return lines;
  return [...lines.slice(0, limit - 1), `${lines[limit - 1]}…`];
}

const asked = new Set<string>();
/** The website's fonts, ready to draw with; after three seconds it goes on without them. */
async function fonts(look: StoryLook): Promise<void> {
  const names = [...new Set([look.heading, look.body])].filter(Boolean);
  const load = Promise.all(names.map(async (name) => {
    if (!asked.has(name)) {
      asked.add(name);
      await new Promise<void>((done) => { const link = document.createElement("link"); link.rel = "stylesheet"; link.href = googleFontHref(name); link.onload = link.onerror = () => done(); document.head.append(link); });
    }
    await document.fonts.load(`600 80px "${name}"`);
  })).catch(() => { /* drawn in the plain font */ });
  await Promise.race([load, new Promise((done) => setTimeout(done, 3000))]);
}

/** A photo the browser lets us draw with, or null. */
export async function storyPhoto(src: string): Promise<HTMLImageElement | null> {
  if (!src) return null;
  try {
    const img = new Image();
    if (!src.startsWith("data:")) img.crossOrigin = "anonymous";
    img.src = src;
    await img.decode();
    return img;
  } catch { return null; }
}

export async function drawStory({ look, words, shop, photo }: { look: StoryLook; words: string; shop: string; photo: HTMLImageElement | null }): Promise<Blob> {
  await fonts(look);
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const g = canvas.getContext("2d");
  if (!g) throw new Error("no canvas");
  g.fillStyle = look.back;
  g.fillRect(0, 0, W, H);
  if (photo) {
    const scale = Math.max(W / photo.naturalWidth, PHOTO / photo.naturalHeight), w = photo.naturalWidth * scale, h = photo.naturalHeight * scale;
    g.save();
    g.beginPath(); g.rect(0, 0, W, PHOTO); g.clip();
    g.drawImage(photo, (W - w) / 2, (PHOTO - h) / 2, w, h);
    g.restore();
  }
  g.fillStyle = look.ink;
  g.textBaseline = "alphabetic";
  const big = photo ? 96 : 150;
  g.font = `600 ${big}px "${look.heading}", system-ui, sans-serif`;
  const lines = storyLines(words, W - SIDE * 2, (line) => g.measureText(line).width, photo ? 2 : 4);
  let y = photo ? PHOTO + 170 : 700;
  g.font = `500 42px "${look.body}", system-ui, sans-serif`;
  g.fillText(shop, SIDE, y - (photo ? 80 : 190), W - SIDE * 2);
  g.font = `600 ${big}px "${look.heading}", system-ui, sans-serif`;
  y += photo ? 30 : 0;
  for (const line of lines) { g.fillText(line, SIDE, y, W - SIDE * 2); y += big * 1.08; }
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("no picture"))), "image/png"));
}
