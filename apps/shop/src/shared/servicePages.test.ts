import { expect, it } from "vitest";
import { findServicePage, liveServicePages, savedServicePages, servicePages, serviceSlug } from "./servicePages";

const svc = (id: string, name: string, active = true) => ({ id, name, active });

it("makes a plain address from a name", () => {
  expect(serviceSlug("Cut & style")).toBe("cut-and-style");
  expect(serviceSlug("Coupe d'été")).toBe("coupe-d-ete");
  expect(serviceSlug("  60-min / massage!  ")).toBe("60-min-massage");
  expect(serviceSlug("カット")).toBe("service");
  expect(serviceSlug("a ".repeat(80))).toMatch(/^[a-z-]{1,60}$/);
});
it("tells two of the same name apart, and each keeps its own", () => {
  const first = servicePages([svc("a", "Cut"), svc("b", "Cut")], undefined);
  expect(first).toEqual([{ id: "a", slug: "cut" }, { id: "b", slug: "cut-2" }]);
  expect(servicePages([svc("b", "Cut"), svc("a", "Cut")], first).map((p) => p.slug)).toEqual(["cut-2", "cut"]);
  expect(servicePages([svc("b", "Cut")], first)).toEqual([{ id: "b", slug: "cut-2" }]);
});
it("remembers the old address after a rename, unless another service takes it", () => {
  const one = servicePages([svc("a", "Cut")], []);
  const two = servicePages([svc("a", "Cut and style")], one);
  expect(two).toEqual([{ id: "a", slug: "cut-and-style", was: ["cut"] }]);
  expect(servicePages([svc("a", "Cut and style")], two)).toEqual(two);
  expect(servicePages([svc("a", "Cut and style"), svc("b", "Cut")], two)).toEqual([{ id: "a", slug: "cut-and-style" }, { id: "b", slug: "cut" }]);
  expect(servicePages([svc("a", "Cut")], two)).toEqual([{ id: "a", slug: "cut", was: ["cut-and-style"] }]);
});
it("never shows the name of a service that was never public, and hides one switched off", () => {
  expect(servicePages([svc("a", "Secret idea", false)], [])).toEqual([]);
  const off = servicePages([svc("a", "Cut", false)], [{ id: "a", slug: "cut", was: ["trim"] }]);
  expect(off).toEqual([{ id: "a", slug: "cut", was: ["trim"], off: true }]);
  expect(liveServicePages({ bookingsLive: true, servicePages: off })).toEqual([]);
  expect(findServicePage(off, "cut")).toBeNull();
  expect(servicePages([svc("a", "Cut")], off)).toEqual([{ id: "a", slug: "cut", was: ["trim"] }]);
});
it("finds a page by its address, its old one and any letter case", () => {
  const pages = [{ id: "a", slug: "cut-and-style", was: ["cut"] }];
  expect(findServicePage(pages, "cut-and-style")).toEqual({ page: pages[0], moved: false });
  expect(findServicePage(pages, "cut")).toEqual({ page: pages[0], moved: true });
  expect(findServicePage(pages, "Cut-And-Style")?.moved).toBe(true);
  expect(findServicePage(pages, "gone")).toBeNull();
});
it("lists none while bookings are off, and drops a badly formed entry", () => {
  expect(liveServicePages({ bookingsLive: false, servicePages: [{ id: "a", slug: "cut" }] })).toEqual([]);
  expect(savedServicePages([{ id: "a", slug: "../x" }, null, { slug: "b" }, { id: "c", slug: "ok" }])).toEqual([{ id: "c", slug: "ok" }]);
});
