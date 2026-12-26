import { describe, expect, it } from "vitest";
import { afterPayingAs, previewPath, showsAfterPaying } from "./previewPaths";
import { previewRoute } from "./studioWorkflow";
import { AFTER_PAYING_STATES, afterPayingFrom, previewLanding, previewSampleOrder, type AfterPaying } from "../../features/site/previewSampleCart";
import { checkoutFlow, confirmationView, initialFlow } from "../../features/site/checkoutFlow";
import { COPY_SCHEMA } from "../../features/site/storeCopy";

const page = (as: AfterPaying) => {
  const flow = previewLanding(as).reduce(checkoutFlow, initialFlow);
  if (flow.step !== "confirming") throw new Error("not a page after paying");
  return { ...confirmationView(flow, previewSampleOrder([], as)), again: flow.previousPaid };
};

describe("the pages after paying, in the designer", () => {
  it("shows each one with the words a real order would get", () => {
    expect(page("paid")).toMatchObject({ headline: "coOrderConfirmed", status: "coConfirmationSent", again: false });
    expect(page("processing")).toMatchObject({ headline: "coFinalizing", status: "coPaymentProcessing" });
    expect(page("later")).toMatchObject({ headline: "coOrderPlaced", status: null, manual: true });
    expect(page("checking").status).toBe("coConfirming");
    expect(page("slow").status).toBe("coConfirmingSlow");
    expect(page("unsure").status).toBe("coConfirmingUnverified");
    expect(page("again").again).toBe(true);
  });

  it("turns to the page a word is on, for every status line and headline", () => {
    for (const as of AFTER_PAYING_STATES) for (const key of [page(as).status].filter(Boolean) as string[]) {
      if (as !== "again") expect(afterPayingAs(key), key).toBe(as);
      expect(showsAfterPaying(key), key).toBe(true);
    }
    expect(afterPayingAs("checkoutPaymentInstructions.background")).toBe("later");
    expect(afterPayingAs("coThanks")).toBeUndefined();
    expect(afterPayingAs("coPaymentNote")).toBeUndefined();
  });

  it("only turns for words that exist", () => {
    const keys = COPY_SCHEMA.find(g => g.group === "Checkout")!.fields.map(f => f.key).filter(showsAfterPaying);
    expect(keys).toEqual(expect.arrayContaining(["coPending", "coCheckEmail", "coFinalizing", "coPreviousPaid"]));
    expect(keys).not.toContain("coPay");
  });

  it("carries the page in the preview's address and reads it back", () => {
    for (const as of AFTER_PAYING_STATES) {
      const path = previewPath({ id: "cartPage" }, { pages: [], after: as });
      expect(afterPayingFrom(path.split("?")[1])).toBe(as);
      expect(previewRoute(`https://shop.example${path}&preview=true`, "/", {} as any)).toEqual({ templateId: "cartPage", after: as });
    }
    expect(previewPath({ id: "cartPage" }, { pages: [] })).toBe("/checkout");
    expect(afterPayingFrom("?state=nonsense")).toBe("paid");
  });

  it("ships a printed sample and not a digital one, and names no town", () => {
    const thing = { id: "a", title: "Mug", retailPrice: 9 };
    expect(previewSampleOrder([thing])).toMatchObject({ shippingMethod: "Standard", customer: { address: { street: "12 Example Street" } } });
    expect(previewSampleOrder([{ ...thing, digital: true }])).not.toHaveProperty("shippingMethod");
  });
});
