// The picture as a small 3D file (GLB), so the phone's camera can hang it on a wall: a flat print, or a print in its frame,
// at its real size in metres. Made in the browser from the shop's own photo; the phone's viewer reads it from memory.
import { FRAME_WIDTH, type Crop, type Frame } from "./wall";

/** Frame colours as the viewer wants them (red, green, blue, 0 to 1, linear light). "" is the paper's own edge. */
const TONE: Record<Frame, [number, number, number]> = { "": [0.9, 0.89, 0.85], oak: [0.58, 0.26, 0.09], black: [0.014, 0.013, 0.011], white: [0.96, 0.95, 0.92], walnut: [0.147, 0.061, 0.03], gold: [0.58, 0.36, 0.071], silver: [0.48, 0.5, 0.53] };
/** Longest side of the photo inside the file, in pixels: sharp a step away, quick to make on a phone. */
export const FACE_PIXELS = 1600;

type Shape = { at: number[]; out: number[]; uv: number[]; tri: number[] };
/** A flat four-sided face, corners anticlockwise from its bottom left as you look at it. */
function face(s: Shape, corners: number[][], out: number[]) {
  const n = s.at.length / 3;
  corners.forEach((c) => { s.at.push(...c); s.out.push(...out); });
  s.uv.push(0, 1, 1, 1, 1, 0, 0, 0);
  s.tri.push(n, n + 1, n + 2, n, n + 2, n + 3);
}
function box(s: Shape, [x, X]: number[], [y, Y]: number[], [z, Z]: number[]) {
  face(s, [[x, y, Z], [X, y, Z], [X, Y, Z], [x, Y, Z]], [0, 0, 1]);
  face(s, [[X, y, z], [x, y, z], [x, Y, z], [X, Y, z]], [0, 0, -1]);
  face(s, [[X, y, Z], [X, y, z], [X, Y, z], [X, Y, Z]], [1, 0, 0]);
  face(s, [[x, y, z], [x, y, Z], [x, Y, Z], [x, Y, z]], [-1, 0, 0]);
  face(s, [[x, Y, Z], [X, Y, Z], [X, Y, z], [x, Y, z]], [0, 1, 0]);
  face(s, [[x, y, z], [X, y, z], [X, y, Z], [x, y, Z]], [0, -1, 0]);
}
const shape = (): Shape => ({ at: [], out: [], uv: [], tri: [] });

/** A GLB of the picture, `w` × `h` centimetres, standing up with its back at 0 so it lies flat on the wall. */
export function pictureModel({ w, h, frame, jpeg }: { w: number; h: number; frame: Frame; jpeg: Uint8Array }): Uint8Array {
  const x = w / 200, y = h / 200, f = frame ? FRAME_WIDTH / 100 : 0, deep = 0.024, back = frame ? 0.008 : 0.004, front = shape(), body = shape();
  face(front, [[-x, -y, back + 0.0006], [x, -y, back + 0.0006], [x, y, back + 0.0006], [-x, y, back + 0.0006]], [0, 0, 1]);
  box(body, [-x, x], [-y, y], [0, back]);
  if (frame) {
    box(body, [-x - f, -x], [-y - f, y + f], [0, deep]); box(body, [x, x + f], [-y - f, y + f], [0, deep]);
    box(body, [-x, x], [y, y + f], [0, deep]); box(body, [-x, x], [-y - f, -y], [0, deep]);
  }
  const parts: Uint8Array[] = [], bufferViews: any[] = [], accessors: any[] = [];
  let size = 0;
  const put = (bytes: Uint8Array, target?: number) => {
    bufferViews.push({ buffer: 0, byteOffset: size, byteLength: bytes.byteLength, ...(target ? { target } : {}) });
    parts.push(bytes);
    const gap = (4 - (bytes.byteLength % 4)) % 4;
    if (gap) parts.push(new Uint8Array(gap));
    size += bytes.byteLength + gap;
    return bufferViews.length - 1;
  };
  const numbers = (list: number[], wide: number, type: string) => {
    const side = (pick: (...n: number[]) => number) => Array.from({ length: wide }, (_, i) => Math.fround(pick(...list.filter((_, k) => k % wide === i))));
    accessors.push({ bufferView: put(new Uint8Array(new Float32Array(list).buffer), 34962), componentType: 5126, count: list.length / wide, type, min: side(Math.min), max: side(Math.max) });
    return accessors.length - 1;
  };
  const primitive = (s: Shape, material: number) => {
    const attributes = { POSITION: numbers(s.at, 3, "VEC3"), NORMAL: numbers(s.out, 3, "VEC3"), TEXCOORD_0: numbers(s.uv, 2, "VEC2") };
    accessors.push({ bufferView: put(new Uint8Array(new Uint16Array(s.tri).buffer), 34963), componentType: 5123, count: s.tri.length, type: "SCALAR" });
    return { attributes, indices: accessors.length - 1, material };
  };
  const primitives = [primitive(front, 0), primitive(body, 1)], image = put(jpeg);
  const metal = frame === "gold" || frame === "silver";
  const json = JSON.stringify({
    asset: { version: "2.0" }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0, name: "Picture" }], meshes: [{ primitives }],
    materials: [
      { name: "Print", pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0, roughnessFactor: 0.9 } },
      { name: "Frame", pbrMetallicRoughness: { baseColorFactor: [...TONE[frame], 1], metallicFactor: metal ? 0.6 : 0, roughnessFactor: metal ? 0.4 : 0.65 } },
    ],
    textures: [{ source: 0, sampler: 0 }], samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 33071, wrapT: 33071 }], images: [{ bufferView: image, mimeType: "image/jpeg" }],
    accessors, bufferViews, buffers: [{ byteLength: size }],
  });
  const words = new TextEncoder().encode(json), pad = (4 - (words.byteLength % 4)) % 4, total = 12 + 8 + words.byteLength + pad + 8 + size;
  const file = new Uint8Array(total), view = new DataView(file.buffer);
  [0x46546c67, 2, total, words.byteLength + pad, 0x4e4f534a].forEach((n, i) => view.setUint32(i * 4, n, true));
  file.set(words, 20);
  file.fill(0x20, 20 + words.byteLength, 20 + words.byteLength + pad);
  let at = 20 + words.byteLength + pad;
  view.setUint32(at, size, true);
  view.setUint32(at + 4, 0x004e4942, true);
  at += 8;
  for (const part of parts) { file.set(part, at); at += part.byteLength; }
  return file;
}

/** The part of the photo to print, in the photo's own pixels, trimmed evenly to the shape it is sold in (as `Art` draws it). */
export function facePart(crop: Crop, photo: { w: number; h: number }, w: number, h: number) {
  let pw = crop.w * photo.w, ph = crop.h * photo.h;
  const cx = (crop.x + crop.w / 2) * photo.w, cy = (crop.y + crop.h / 2) * photo.h;
  if (pw / ph > w / h) pw = ph * (w / h); else ph = pw / (w / h);
  return { x: cx - pw / 2, y: cy - ph / 2, w: pw, h: ph };
}
