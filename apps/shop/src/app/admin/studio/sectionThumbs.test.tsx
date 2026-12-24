import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { SectionThumb, thumbDesign } from "./sectionThumbs";
import { designsToTry, sectionDesigns, withDesign } from "./sectionDesigns";
import { getBlockFields, getBlocksKey, getSectionFields, SECTION_REGISTRY } from "../ThemeEditorExtensions";

const look = { bg: "#f6f1e8", fg: "#1c1a17", accent: "#c2410c", font: "Newsreader", photos: ["/samples/home/a.webp", "/samples/home/b.webp"] };

describe("Add section pictures", () => {
  it("read where a design puts its words and photo, and its dark or bright band", () => {
    expect(thumbDesign({ columnsDesktop: 2, productSource: "onSale" })).toMatchObject({ across: 2, tag: "sale" });
    expect(thumbDesign({ align: "left" })).toMatchObject({ align: "left", photoRight: false, photoTop: false, band: "page" });
    expect(thumbDesign({ textAlign: "center", layout: "image-right" }).photoRight).toBe(true);
    expect(thumbDesign({ colorSchemeId: "scheme-inverse" }).band).toBe("dark");
    expect(thumbDesign({ colorSchemeId: "scheme-accent" }).band).toBe("bright");
  });

  it("draw in the shop's colours, heading font and sample photos", () => {
    const html = renderToStaticMarkup(<SectionThumb type="ImageWithTextSection" settings={{ align: "left" }} look={look} />);
    expect(html).toContain("background:#f6f1e8");
    expect(html).toContain('href="/samples/home/a.webp"');
    expect(html).toContain('fill="#c2410c"');
    expect(html).toContain("Newsreader");
    expect(html).toContain("text-align:left");
  });

  it("swap the page colours on a dark band", () => {
    const html = renderToStaticMarkup(<SectionThumb type="TextContentSection" settings={{ colorSchemeId: "scheme-inverse" }} look={look} />);
    expect(html).toContain("background:#1c1a17;color:#f6f1e8");
  });

  it("draw every design without a look too (plain lines, as before)", () => {
    for (const d of sectionDesigns(SECTION_REGISTRY as any[])) {
      const html = renderToStaticMarkup(<SectionThumb type={d.type} settings={d.settings} />);
      expect(html).toContain("<svg");
      expect(html).not.toContain("<image");
    }
  });

  it("show the part's own photo and headline, and no two layouts of an opening look the same", () => {
    const part = { id: "a", type: "PhotoOpeningSection", settings: { layout: "bottom", title: "Mugs from our kiln", imageUrl: "/mine.webp", ctaText: "Shop" } };
    const drawn = designsToTry(part as any, SECTION_REGISTRY as any[]).map(d => {
      const as = withDesign(part as any, d.id, SECTION_REGISTRY as any[], getBlocksKey, t => getBlockFields(t).map(f => f.key), getSectionFields as any);
      return renderToStaticMarkup(<SectionThumb type={as.type} settings={as.settings} look={look} />);
    });
    for (const html of drawn) expect(html).toContain("Mugs from our kiln");
    expect(drawn.filter(html => html.includes("/mine.webp"))).toHaveLength(drawn.length - 2); // all but the two without a photo (big words, only your drawing)
    expect(new Set(drawn).size).toBe(drawn.length);
  });
});
