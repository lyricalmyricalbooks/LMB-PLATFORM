// @vitest-environment jsdom
// The shop status, account and shop menus, with the control room's switch off (as they were) and on.
import { act, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ShopStatusMenu } from "../riso/shellParts";
import { ActionMenu } from "../riso/components";
import { inNewOrder, NewMenus } from "./newMenus";
import { alsoCalled } from "./alsoCalled";
import { EXPENSE_CATEGORIES } from "../stockroom/taxExpense";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | null = null;
afterEach(() => { act(() => root?.unmount()); root = null; document.body.innerHTML = ""; });
const show = (what: ReactElement, on: boolean) => {
  root = createRoot(document.body.appendChild(document.createElement("div")));
  act(() => root!.render(<NewMenus.Provider value={on}>{what}</NewMenus.Provider>));
  act(() => document.querySelector<HTMLElement>("[aria-haspopup=menu]")!.click());
};
const items = () => [...document.querySelectorAll('[role="menuitem"]')].map((el) => el.textContent!.trim());

describe("the top menus", () => {
  const status = (more = {}) => <ShopStatusMenu wallOn={false} checkoutPaused={false} onSetWall={vi.fn()} onOpenSettings={vi.fn()} onCopyLink={vi.fn()} {...more} />;
  it("shop status is as it was while the switch is off", () => {
    show(status(), false);
    expect(items()).toEqual(["Close the shop (under construction)", "Copy shop link", "Store status settings"]);
    expect(document.querySelector(".rp-menu-new")).toBeNull();
  });
  it("shop status says how the shop is, and closing it comes last", () => {
    const onSetWall = vi.fn();
    show(status({ onSetWall }), true);
    expect(document.querySelector(".rp-menu-face")!.textContent).toBe("Your shop is openShoppers can browse and buy.");
    expect(items()).toEqual(["Copy shop link", "Shop status settings", "Close the shop…You can open it again any time"]);
    act(() => [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].at(-1)!.click());
    expect(onSetWall).toHaveBeenCalledWith(true);
    expect(document.querySelector('[role="menu"]')).toBeNull();
  });
  it("a closed shop offers to open", () => {
    show(status({ wallOn: true }), true);
    expect(items().at(-1)).toBe("Open the shop");
    expect(document.querySelector(".rp-menu-face")!.getAttribute("data-tone")).toBe("apricot");
  });
  it("the shared menu is the same either way (Julian keeps it)", () => {
    const menu = <ActionMenu label="More for products" text="More" actions={[{ label: "Bring in products", onSelect: () => {} }, { label: "Delete", tone: "danger", onSelect: () => {} }]} />;
    const html = [false, true].map((on) => { show(menu, on); const out = document.querySelector(".rp-menu")!.outerHTML.replace(/_r_\w+_|:r\w+:/g, ""); act(() => root!.unmount()); document.body.innerHTML = ""; return out; });
    expect(html[1]).toBe(html[0]);
  });
  it("Log out stays last", () => {
    expect(inNewOrder([{ key: "logout" }, { key: "help" }, { key: "stores" }, { key: "brand-new" }]).map((a) => a.key)).toEqual(["stores", "help", "brand-new", "logout"]);
  });
});

it("tape finds packaging, and every spending group with other words is a real one", () => {
  expect(EXPENSE_CATEGORIES.filter((c) => /\btape\b/.test(alsoCalled(c)))).toEqual(["Packaging Materials"]);
  expect(EXPENSE_CATEGORIES.filter((c) => alsoCalled(c)).length).toBeGreaterThan(15);
});
