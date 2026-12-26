import { expect, test } from "vitest";
import { routerPath } from "./languageAddress";

test("a drawn link loses only the part of the address the router adds itself", () => {
  expect(["/fr/book?service=cut", "/fr", "/book", "/france/x", "https://a.example/"].map((href) => routerPath(href, "/fr"))).toEqual(["/book?service=cut", "/", "", "", ""]);
  expect(["/book", "/", "//a.example", "mailto:owner@example.com", ""].map((href) => routerPath(href, ""))).toEqual(["/book", "/", "", "", ""]);
});
