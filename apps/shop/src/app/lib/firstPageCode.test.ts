import { expect, it, vi } from "vitest";
import { firstPageCode } from "./firstPageCode";

vi.mock("../components/MainSite", () => ({ page: "home" }));
vi.mock("../features/site/BookDetail", () => ({ page: "product" }));
vi.mock("../features/site/PageView", () => ({ page: "page" }));
const at = (pathname: string, search: string, framed = true) => { const win: any = { location: { pathname, search } }; win.parent = framed ? {} : win; return win as Window; };

it("only a shop shown inside the admin waits for its first page's code", async () => {
  expect(firstPageCode(at("/", "", true))).toBeNull();
  expect(firstPageCode(at("/", "?preview=true", false))).toBeNull();
  expect(await firstPageCode(at("/", "?preview=true"))).toMatchObject({ page: "home" });
  expect(await firstPageCode(at("/books/night-pages", "?preview=true"))).toMatchObject({ page: "product" });
  expect(await firstPageCode(at("/page/about", "?preview=true"))).toMatchObject({ page: "page" });
  expect(firstPageCode(at("/track", "?preview=true"))).toBeNull();
});
