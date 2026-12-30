import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { CurrencyProvider } from "../../CurrencyContext";
import { ColourBandSection } from "./ColourBands";

const band = (title: string) => renderToStaticMarkup(<CurrencyProvider><ColourBandSection settings={{ title }} products={[]} design={{}} hrefOf={() => "/"} linkHref={(u) => u} onOpen={() => {}} follow={() => {}} viewLabel={(t) => t} headStyle={{}} spacing={{}} attrsOf={() => ({})} /></CurrencyProvider>).match(/<section[^>]*>/)![0];

it("a colour band knows how much room its giant word takes, so a phone leaves no empty block", () => {
  expect(band("Home\nand garden")).toMatch(/--band-letters:10;.*--band-lines:2/);
  expect(band("")).toContain("--band-lines:0");
});
