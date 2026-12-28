import { describe, expect, it } from "vitest";
import { CONNECTIONS, keptIn, pageOfPlace, shownOnWebsite } from "./connections";
import { SPOTS } from "./helper/goTo";
import { NAV } from "./riso/nav";
import { keysOf } from "./studio/topicSpec";
import { STYLE_TOPICS } from "./studio/styleTopics";
import { parseStudioLocation, studioHash } from "../lib/studioLocation";

const pages = new Set(NAV.flatMap((n) => [n.id, ...(n.children || []).map((c) => `settings/${c.id}`)]));

describe("the admin and the designer, both ways", () => {
  it("names only admin pages that exist", () => {
    for (const c of CONNECTIONS) {
      if (c.place.startsWith("spot/")) expect(SPOTS[c.place.slice(5)], c.place).toBeTruthy();
      expect(pages.has(pageOfPlace(c.place)), c.place).toBe(true);
    }
  });
  it("names only settings that exist, each as a link the designer opens", () => {
    for (const { at } of CONNECTIONS.flatMap((c) => c.shown)) {
      const [group, topic, key] = at.split("/"), spec = STYLE_TOPICS[group]?.find((t) => t.id === topic);
      expect(spec, at).toBeTruthy();
      if (key) expect(keysOf(spec!), at).toContain(key);
      expect(parseStudioLocation(studioHash({ setting: at }))).toEqual({ setting: at, leftTab: "style" });
    }
  });
  it("sends one page of settings to one place", () => {
    const loud = CONNECTIONS.flatMap((c) => c.shown.filter((s) => !s.quiet).map((s) => s.at));
    expect(new Set(loud).size).toBe(loud.length);
  });
  it("points only where most of the settings belong, and only to a page the shop has", () => {
    const yes = () => true;
    expect(keptIn(["productPage/delivery", "productPage/delivery"], yes)?.place).toBe("settings/shipping");
    expect(keptIn(["productPage/delivery", "productPage/layout"], yes)).toBeNull();
    expect(keptIn(["productPage/delivery"], () => false)).toBeNull();
    expect(keptIn([], yes)).toBeNull();
  });
  it("lists where a page shows, its parts together", () => {
    expect(shownOnWebsite("settings/shipping").map((s) => s.at)).toContain("cartDrawer/freeShip");
    expect(shownOnWebsite("settings/general").map((s) => s.at)).toEqual(expect.arrayContaining(["footer/social", "footer/shows", "elements/soon"]));
    expect(shownOnWebsite("team")).toEqual([]);
  });
});
