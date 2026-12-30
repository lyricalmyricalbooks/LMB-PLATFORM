import { expect, it } from "vitest";
import { hasLiveCamera } from "./liveCamera";
import { facePart, pictureModel } from "./model";
import { WHOLE } from "./wall";

/** Opens a GLB the way a viewer does. */
function open(file: Uint8Array) {
  const v = new DataView(file.buffer), words = v.getUint32(12, true), json = JSON.parse(new TextDecoder().decode(file.slice(20, 20 + words)));
  expect([v.getUint32(0, true), v.getUint32(4, true), v.getUint32(8, true), v.getUint32(20 + words + 4, true)]).toEqual([0x46546c67, 2, file.byteLength, 0x004e4942]);
  expect(20 + words + 8 + v.getUint32(20 + words, true)).toBe(file.byteLength);
  return { json, bin: file.slice(28 + words) };
}
const across = (json: any) => [0, 1, 2].map((i) => {
  const at = json.meshes[0].primitives.map((p: any) => json.accessors[p.attributes.POSITION]);
  return +(Math.max(...at.map((a: any) => a.max[i])) - Math.min(...at.map((a: any) => a.min[i]))).toFixed(4);
});

it("makes the print at its real size in metres, flat against the wall, frame outside it", () => {
  const jpeg = new Uint8Array([1, 2, 3, 4, 5]);
  const bare = open(pictureModel({ w: 50, h: 70, frame: "", jpeg })), oak = open(pictureModel({ w: 50, h: 70, frame: "oak", jpeg }));
  expect(across(bare.json).slice(0, 2)).toEqual([0.5, 0.7]);
  expect(across(oak.json)).toEqual([0.548, 0.748, 0.024]);
  for (const { json, bin } of [bare, oak]) {
    expect(Math.min(...json.meshes[0].primitives.map((p: any) => json.accessors[p.attributes.POSITION].min[2]))).toBe(0);
    const pic = json.bufferViews[json.images[0].bufferView];
    expect([...bin.slice(pic.byteOffset, pic.byteOffset + pic.byteLength)]).toEqual([...jpeg]);
    for (const view of json.bufferViews) expect(view.byteOffset % 4).toBe(0);
    for (const p of json.meshes[0].primitives) {
      const index = json.accessors[p.indices], at = json.bufferViews[index.bufferView];
      expect(Math.max(...new Uint16Array(bin.slice(at.byteOffset, at.byteOffset + at.byteLength).buffer))).toBeLessThan(json.accessors[p.attributes.POSITION].count);
    }
  }
});
it("prints only the marked part, trimmed evenly to the size sold", () => {
  expect(facePart(WHOLE, { w: 1000, h: 1000 }, 50, 100)).toEqual({ x: 250, y: 0, w: 500, h: 1000 });
  expect(facePart({ x: 0.5, y: 0.5, w: 0.5, h: 0.5 }, { w: 200, h: 100 }, 20, 10)).toEqual({ x: 100, y: 50, w: 100, h: 50 });
});
it("offers the camera only where the phone says it can", async () => {
  const page = (ar: boolean) => ({ createElement: () => ({ relList: { supports: () => ar } }) }) as any;
  expect(await hasLiveCamera({}, page(true))).toBe(true);
  expect(await hasLiveCamera({ xr: { isSessionSupported: async () => true } }, page(false))).toBe(true);
  expect(await hasLiveCamera({ xr: { isSessionSupported: async () => { throw new Error("blocked"); } } }, page(false))).toBe(false);
  expect(await hasLiveCamera({}, page(false))).toBe(false);
});
