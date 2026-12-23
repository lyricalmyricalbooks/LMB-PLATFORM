// For product and shop page tests that leave the section renderer out: TemplateSections shows only the page's built-in parts
// (photos and buying, related, reviews, recently viewed), in their usual order, and the shop page only its products. Use it with
// vi.mock("…/sectionRender", async () => (await import("…/productParts.mock")).sectionRenderMock).
import { Fragment, useContext } from "react";
import { PRODUCT_PARTS, SHOP_PART } from "../features/site/pageParts";
import { ProductPartsContext } from "./productParts";

function TemplateSections() {
  const parts = useContext(ProductPartsContext);
  return <>{[SHOP_PART, ...PRODUCT_PARTS].map(p => <Fragment key={p.type}>{parts[p.type]}</Fragment>)}</>;
}
export const sectionRenderMock = { TemplateSections, GlobalSections: () => null, GroupSections: () => null, SectionList: () => null };
