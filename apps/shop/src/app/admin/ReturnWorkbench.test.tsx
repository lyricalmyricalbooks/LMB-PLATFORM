// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, test, vi } from "vitest";
import { ReturnWorkbench } from "./ReturnWorkbench";
import { adminApi } from "./api";
import { returnLabelFiles } from "./returnLabel";
import { inspectLine } from "./ReturnInspection";
import { inspectedSummary, returnLines } from "../../shared/returnReview";

vi.mock("./api", () => ({ adminApi: { refundOrder: vi.fn(), manageReturn: vi.fn(), getBook: vi.fn() } }));
vi.mock("react-hot-toast", () => ({ default: { success: vi.fn() } }));
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const items = [
  { id: "a", title: "Shirt", variantId: "m", variantName: "M", price: 25, quantity: 2 },
  { id: "b", title: "Scarf", price: 10, quantity: 1 },
  { id: "c", title: "Guide", price: 5, quantity: 1, isDigital: true },
];
const inspection = [
  { id: "a", index: 0, ordered: 2, quantity: 1, restockQuantity: 1, condition: "resellable" },
  { id: "b", index: 1, ordered: 1, quantity: 0, restockQuantity: 0, condition: "not_returned" },
];
const order = { id: "order", items, total: 65, paymentStatus: "paid", paymentMethod: "Stripe", expectedAmountMinor: 6500, expectedCurrency: "USD",
  customerRequest: { type: "return", status: "open" }, returnProgress: { state: "inspected" },
  operations: { returnCase: { state: "inspected", inspection } } };

let root: ReturnType<typeof createRoot>;
async function show(data: any = order) {
  if (!root) root = createRoot(document.body.appendChild(document.createElement("div")));
  await act(async () => root.render(<ReturnWorkbench order={data} onUpdated={async () => {}} />));
}
afterEach(() => {
  if (root) act(() => root.unmount());
  root = undefined!;
  document.body.replaceChildren();
  document.documentElement.lang = "";
  vi.clearAllMocks();
});
const button = (text: string) => [...document.querySelectorAll("button")].find(x => x.textContent?.includes(text))!;
const click = async (text: string) => act(async () => button(text).click());
const enter = (input: HTMLInputElement, value: string) => act(() => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
});
const fields = () => document.querySelectorAll<HTMLInputElement>('input[inputmode="numeric"]');

test("missing, duplicate or inconsistent physical lines never authorize a refund", async () => {
  const lines = returnLines(order);
  expect(lines).toHaveLength(2);
  for (const rows of [[inspection[0]], [inspection[0], inspection[0]], [inspection[0], { ...inspection[1], id: "x" }],
    [{ ...inspection[0], condition: "damaged" }, inspection[1]]]) expect(inspectedSummary(lines, rows)).toBeNull();
  await show({ ...order, operations: { returnCase: { inspection: [inspection[0]] } } });
  expect(button("Review refund")).toBeUndefined();
  expect(document.querySelector('[role="alert"]')?.textContent).toContain("does not match");
});

test("mixed stock cannot exceed received quantity and blank is distinct from zero", () => {
  const item = returnLines(order)[0];
  expect(inspectLine(item)).toBeNull();
  expect(inspectLine(item, { quantity: "0", condition: "" })?.restockQuantity).toBe(0);
  expect(inspectLine(item, { quantity: "1", condition: "mixed", restockQuantity: "2" })).toBeNull();
  expect(inspectLine(item, { quantity: "2", condition: "mixed", restockQuantity: "1" })?.restockQuantity).toBe(1);
});

test("bulk inspection preserves entered zeros and supports undo and review before saving", async () => {
  await show({ ...order, returnProgress: { state: "received" }, operations: {} });
  enter(fields()[1], "0");
  await click("Mark blank");
  expect([...fields()].map(x => x.value)).toEqual(["2", "0"]);
  await click("Undo fill");
  expect([...fields()].map(x => x.value)).toEqual(["", "0"]);
  await click("Mark blank");
  await click("Review inspection");
  expect(adminApi.manageReturn).not.toHaveBeenCalled();
  await click("Go back");
  await click("Review inspection");
  await click("Save inspection");
  expect(adminApi.manageReturn).toHaveBeenCalledWith("order", "inspected", expect.objectContaining({
    inspection: [expect.objectContaining({ quantity: 2, condition: "resellable" }), expect.objectContaining({ quantity: 0 })],
  }));
});

test("French partial amount preserves cents and requires confirmation", async () => {
  document.documentElement.lang = "fr-CA";
  vi.mocked(adminApi.getBook).mockResolvedValue(null as any);
  await show();
  const input = document.querySelector<HTMLInputElement>('input[inputmode="decimal"]')!;
  enter(input, "66,00");
  expect(button("Vérifier le remboursement").disabled).toBe(true);
  enter(input, "12,50");
  await click("Vérifier le remboursement");
  expect(adminApi.refundOrder).not.toHaveBeenCalled();
  expect(document.querySelector('[role="dialog"]')?.textContent).toContain("12,50");
  await click("Confirmer le remboursement");
  expect(adminApi.refundOrder).toHaveBeenCalledWith("order", expect.objectContaining({ amountMinor: 1250, returnRevision: expect.any(String) }));
});

test("remaining balance triggers full refund warning and changes invalidate confirmation", async () => {
  vi.mocked(adminApi.getBook).mockResolvedValue(null as any);
  await show();
  enter(document.querySelector<HTMLInputElement>('input[inputmode="decimal"]')!, "65");
  await click("Review refund");
  expect(document.querySelector('[role="dialog"]')?.textContent).toContain("Entire balance");
  await show({ ...order, refundedAmountMinor: 100 });
  expect(button("Confirm refund").disabled).toBe(true);
  expect(adminApi.refundOrder).not.toHaveBeenCalled();
});

test("stock loading failure can be retried and exchange requires a separate confirmation", async () => {
  vi.mocked(adminApi.getBook).mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce({
    retailPrice: 25, variants: [{ id: "m", price: 25 }, { id: "l", name: "Large", price: 25, stock: 1 }],
  } as any);
  await show();
  await click("Reload stock");
  const select = document.querySelector("select")!;
  act(() => { select.value = "l"; select.dispatchEvent(new Event("change", { bubbles: true })); });
  await click("Review exchange");
  expect(adminApi.manageReturn).not.toHaveBeenCalled();
  expect(document.querySelector('[role="dialog"]')?.textContent).toContain("Large");
  await click("Exchange and close");
  expect(adminApi.manageReturn).toHaveBeenCalledWith("order", "exchange", expect.objectContaining({ swaps: [{ index: 0, toVariantId: "l", quantity: 1 }] }));
});

test("manual refund attestation applies to one review only", async () => {
  vi.mocked(adminApi.getBook).mockResolvedValue(null as any);
  await show({ ...order, paymentMethod: "Cash" });
  await click("Review refund");
  expect(button("Confirm refund").disabled).toBe(true);
  act(() => document.querySelector<HTMLInputElement>('[role="dialog"] input[type="checkbox"]')!.click());
  expect(button("Confirm refund").disabled).toBe(false);
  await click("Go back");
  await click("Review refund");
  expect(button("Confirm refund").disabled).toBe(true);
  expect(adminApi.refundOrder).not.toHaveBeenCalled();
});

test("keyboard draft edits never publish before staff confirm the exact customer text", async () => {
  await show({ ...order, operations: {}, returnProgress: undefined });
  const field = document.querySelector("textarea")!;
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(field, "Return to the store");
    field.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await click("Approve and publish");
  expect(document.querySelector('[role="dialog"]')?.textContent).toContain("Return to the store");
  act(() => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
  expect(adminApi.manageReturn).not.toHaveBeenCalled();
  expect(field.value).toBe("Return to the store");
});

test("itemized returns leave requested quantities blank and require fresh confirmation of differences", async () => {
  await show({ ...order, returnProgress: { state: "received" }, operations: {},
    customerRequest: { ...order.customerRequest, items: [{ index: 0, quantity: 1 }] } });
  await click("Set blank unrequested");
  expect([...fields()].map(x => x.value)).toEqual(["", "0"]);
  enter(fields()[0], "2");
  const select = document.querySelector("select")!;
  act(() => { select.value = "resellable"; select.dispatchEvent(new Event("change", { bubbles: true })); });
  await click("Review inspection");
  expect(button("Save inspection").disabled).toBe(true);
  expect(document.querySelector('[role="dialog"]')?.textContent).toContain("(+1)");
  act(() => document.querySelector<HTMLInputElement>('[role="dialog"] input[type="checkbox"]')!.click());
  expect(button("Save inspection").disabled).toBe(false);
  await click("Go back");
  await click("Review inspection");
  expect(button("Save inspection").disabled).toBe(true);
  expect(adminApi.manageReturn).not.toHaveBeenCalled();
});

const asked = { ...order, returnProgress: undefined, operations: {}, customerRequest: { type: "return", status: "open", items: [{ index: 0, quantity: 1 }], reason: "damaged", wants: "gift_card" } };
const pickLabel = (file: File) => act(async () => {
  const input = document.querySelector<HTMLInputElement>("input[type=file]")!;
  Object.defineProperty(input, "files", { configurable: true, value: [file] });
  input.dispatchEvent(new Event("change", { bubbles: true }));
});

test("the request says what went wrong and what they would like", async () => {
  await show(asked);
  expect(document.body.textContent).toContain("Arrived damaged");
  expect(document.body.textContent).toContain("A gift card");
});

test("a label must be a PDF or picture", async () => {
  await show(asked);
  await pickLabel(new File(["x"], "label.txt", { type: "text/plain" }));
  expect(document.querySelector("[role=alert]")?.textContent).toContain("PDF");
  expect(document.body.textContent).toContain("Return label (optional)");
});

test("a label added after the yes is saved on the return, and the old file goes", async () => {
  const upload = vi.spyOn(returnLabelFiles, "upload").mockResolvedValue({ path: "return-labels/order/label-2.pdf", type: "application/pdf" });
  const remove = vi.spyOn(returnLabelFiles, "remove").mockResolvedValue();
  await show({ ...asked, returnProgress: { state: "approved" }, operations: { returnCase: { state: "approved", label: { path: "return-labels/order/label-1.pdf", type: "application/pdf" } } } });
  await pickLabel(new File(["%PDF"], "label.pdf", { type: "application/pdf" }));
  expect(upload).toHaveBeenCalled();
  expect(adminApi.manageReturn).toHaveBeenCalledWith("order", "label", expect.objectContaining({ label: { path: "return-labels/order/label-2.pdf", type: "application/pdf" } }));
  expect(remove).toHaveBeenCalledWith("return-labels/order/label-1.pdf");
});
