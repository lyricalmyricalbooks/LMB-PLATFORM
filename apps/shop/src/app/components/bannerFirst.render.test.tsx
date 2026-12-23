import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { ImageBannerSection } from "./SectionComponents";

const photo = (settings: any) => renderToStaticMarkup(<ImageBannerSection settings={{ imageUrl: "https://example.com/a.jpg", title: "Hello", ...settings }} />).match(/<img[^>]*>/)![0];

it("loads the banner photo first when it opens the page, and only when needed further down", () => {
  expect(photo({ __mainHeading: true })).toMatch(/loading="eager"/);
  expect(photo({ __mainHeading: true })).toMatch(/fetchpriority="high"/i);
  expect(photo({})).toMatch(/loading="lazy"/);
});
