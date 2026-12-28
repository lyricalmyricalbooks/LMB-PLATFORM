// @vitest-environment jsdom
// The shop status, account and shop menus, with the control room's switch off (as they were) and on.
import { act, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ShopStatusMenu } from "../riso/shellParts";
import { ActionMenu } from "../riso/components";
import { inNewOrder, NewMenus } from "./newMenus";
import { dangerLast } from "./menuLook";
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
  const more = (onSelect = () => {}) => <ActionMenu label="More for products" text="More" actions={[{ label: "Delete", tone: "danger", onSelect }, { label: "Import a spreadsheet", onSelect }, { label: "Something nobody planned", hint: "3", onSelect }]} />;
  it("the shared menu is as it was while the switch is off", () => {
    show(more(), false);
    expect(document.querySelector(".rp-menu")!.innerHTML.replace(/<button[^>]*>/g, "<button>")).toBe('<button><span class="rp-menu-item-text">Delete</span></button><button><span class="rp-menu-item-text">Import a spreadsheet</span></button><button><span class="rp-menu-item-text">Something nobody planned</span><span class="rp-menu-hint">3</span></button>');
  });
  it("switched on, every choice has a picture, More says what each does, and Delete is last, red and apart", () => {
    const picked = vi.fn();
    show(more(picked), true);
    expect(items()).toEqual(["Import a spreadsheetBring in many from one file", "Something nobody planned3", "Delete"]);
    expect(document.querySelectorAll(".rp-menu-lead svg")).toHaveLength(3);
    const last = [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].at(-1)!;
    expect([last.dataset.tone, last.dataset.apart]).toEqual(["danger", "true"]);
    act(() => last.click());
    expect(picked).toHaveBeenCalledOnce();
    expect(document.querySelector('[role="menu"]')).toBeNull();
    expect(document.activeElement!.textContent).toBe("More");
  });
  it("a filter opens on the picked choice, ticked, in short rows, and End goes to the last", () => {
    show(<ActionMenu label="Filter" text="Filter" actions={["Drafts", "No photo", "Unsold"].map((label) => ({ label, checked: label === "No photo", hint: "2", onSelect: () => {} }))} />, true);
    expect(document.activeElement!.textContent).toBe("No photo2");
    expect(document.querySelectorAll(".rp-menu-tick svg")).toHaveLength(1);
    expect(document.querySelector(".rp-menu")!.hasAttribute("data-tall")).toBe(false);
    act(() => document.activeElement!.dispatchEvent(new KeyboardEvent("keydown", { key: "End", bubbles: true })));
    expect(document.activeElement!.textContent).toBe("Unsold2");
  });
  it("one row to tick among things to do keeps More tall, and a long hint goes under its name", () => {
    show(<ActionMenu label="More" text="More" actions={[{ label: "Only costs missing a receipt", checked: true, onSelect: () => {} }, { label: "Sorting rules", onSelect: () => {} }, { label: "It’s a big purchase", hint: "Something you keep for years", onSelect: () => {} }]} />, true);
    expect(document.querySelector(".rp-menu")!.hasAttribute("data-tall")).toBe(true);
    expect(document.querySelectorAll(".rp-menu-lead svg")).toHaveLength(3);
    expect(document.querySelector(".rp-menu-hint")).toBeNull();
    expect(document.querySelectorAll(".rp-menu small")[2].textContent).toBe("Something you keep for years");
  });
  it("a menu in named parts keeps its order", () => {
    expect(dangerLast([{ label: "Remove", tone: "danger", group: "A" }, { label: "Edit", group: "B" }]).map((a) => a.label)).toEqual(["Remove", "Edit"]);
  });
  it("Log out stays last", () => {
    expect(inNewOrder([{ key: "logout" }, { key: "help" }, { key: "stores" }, { key: "brand-new" }]).map((a) => a.key)).toEqual(["stores", "help", "brand-new", "logout"]);
  });
});

it("tape finds packaging, and every spending group with other words is a real one", () => {
  expect(EXPENSE_CATEGORIES.filter((c) => /\btape\b/.test(alsoCalled(c)))).toEqual(["Packaging Materials"]);
  expect(EXPENSE_CATEGORIES.filter((c) => alsoCalled(c)).length).toBeGreaterThan(15);
});
