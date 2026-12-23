// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { getBlockFields, getBlocksKey, getSectionFields } from "../ThemeEditorExtensions";
import { designPhotos, pagePhotos } from "./sitePhotos";

const up = (name: string) => `https://firebasestorage.googleapis.com/v0/b/x/o/${name}?alt=media`;
const schema = {
  sectionFields: (type: string) => (type === "Banner" ? [{ key: "imageUrl", kind: "image", label: "Photo" }, { key: "imageAlt", kind: "text" }] : [{ key: "bg", kind: "image" }]),
  blockFields: () => [{ key: "photo", kind: "image", label: "Card photo" }, { key: "photoAlt", kind: "text" }],
  blocksKey: () => "items",
};

describe("photos with no description, beyond the products", () => {
  it("finds a part's photo and its cards', with where each is kept", () => {
    const design = {
      heroPage: { sections: [
        { id: "a", type: "Banner", settings: { title: "Our <b>studio</b>", body: "Two potters.", imageUrl: up("kiln"), items: [{ id: "c", photo: up("mug"), children: [{ id: "d", photo: up("cup"), photoAlt: "IMG_2041.jpg" }] }] } },
        { id: "b", type: "Banner", visible: false, settings: { imageUrl: up("hidden") } },
        { id: "e", type: "Banner", settings: { imageUrl: up("told"), imageAlt: "A shelf of jugs" } },
        { id: "f", type: "Banner", settings: { imageUrl: "/samples/home/mug.webp" } },
        { id: "g", type: "Plain", settings: { bg: up("texture") } },
        { id: "h", type: "Banner", settings: { imageUrl: up("joined"), imageAlt: { $dyn: "book.title" } } },
      ] },
      primaryColor: "#111",
    };
    const found = designPhotos(design, schema);
    expect(found.map((p) => ("at" in p ? [p.at.join("/"), p.box, p.on] : []))).toEqual([
      ["heroPage/sections/#a/settings", "imageAlt", "Our studio"],
      ["heroPage/sections/#a/settings/items/#c", "photoAlt", "Our studio"],
      ["heroPage/sections/#a/settings/items/#c/children/#d", "photoAlt", "Our studio"],
    ]);
    expect(found[0]).toMatchObject({ url: up("kiln"), words: "Our studio. Two potters." });
    expect(designPhotos(undefined, schema)).toEqual([]);
  });

  it("reads the designer's own list of parts", () => {
    const real = { sectionFields: getSectionFields, blockFields: getBlockFields, blocksKey: getBlocksKey };
    const parts = ["HeroSection", "ImageWithTextSection", "SlideshowSection"].filter((t) => getSectionFields(t).length || getBlockFields(t).length);
    expect(parts.length).toBeGreaterThan(0);
    expect(() => designPhotos({ heroPage: { sections: parts.map((type) => ({ id: type, type, settings: {} })) } }, real)).not.toThrow();
  });

  it("finds photos in published pages and posts, each once", () => {
    const body = `<p>The kiln at night.</p><p><img src="${up("kiln")}&amp;token=1"></p><img src="${up("kiln")}&amp;token=1"><img src="${up("b")}" alt="A jug"><img src="https://other.example/x.jpg">`;
    const found = pagePhotos([{ id: "p", title: "News", kind: "post", status: "published", body }, { id: "q", title: "Draft", status: "draft", body }]);
    expect(found).toEqual([{ pageId: "p", url: `${up("kiln")}&token=1`, on: "News", label: "Photo", place: "A blog post called “News”", words: "The kiln at night." }]);
  });
});
