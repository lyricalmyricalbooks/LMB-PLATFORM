import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, it, expect, vi } from "vitest";

vi.mock("./api", () => ({ adminApi: {} }));
vi.mock("./ordersCache", () => ({ getOrdersCached: async () => [], peekOrders: () => null }));
vi.mock("./messagesApi", () => ({ messagesData: { from: async () => [], ordersFor: async () => ({ docs: [], full: false }) } }));

import { CustomerPage, type CustomerPageProps } from "./customers/CustomerPage";
import { CustomerNotes } from "./customers/CustomerNotes";
import { buildCustomers } from "./customerInsights";

const [customer] = buildCustomers([
  { id: "o1", orderId: "LM-1001", paymentStatus: "paid", total: 30, createdAt: "2026-09-01T12:00:00Z", customer: { email: "ada@example.com", name: "Ada Moreau" }, items: [{ id: "b1", title: "Stoneware mug", quantity: 1 }] },
]);
const props: CustomerPageProps = {
  customer, onBack: () => {}, onOpenOrder: () => {}, shopName: "Fern", group: "New", consent: "none", hasAccount: false,
  note: { note: "Likes the blue glaze", tags: ["author"], phone: "" }, notesState: "ok", onRetryNotes: () => {}, onSaveNote: async () => {}, knownTags: ["Author", "wholesale"],
  photoOf: () => "", bookingsOn: false, services: false, packs: [], onBook: () => {},
};

describe("A customer's page", () => {
  it("shows what they spent, what they bought and the note, all at once", () => {
    const html = renderToStaticMarkup(<CustomerPage {...props} />);
    expect(html).toContain("What Ada has spent");
    expect(html).toContain("Stoneware mug");
    expect(html).toContain("Likes the blue glaze");
  });
});

describe("The private note", () => {
  const notes = (over: Partial<Parameters<typeof CustomerNotes>[0]> = {}) => renderToStaticMarkup(
    <CustomerNotes stored={props.note} state="ok" onRetry={() => {}} onSave={async () => {}} knownTags={["Author", "wholesale"]} services={false} showPhone phoneFound="" {...over} />);
  it("can't be typed in before the stored one is read, so it is never replaced with blanks", () => {
    const html = notes({ stored: null, state: "loading" });
    expect(html).toContain("Reading their note");
    expect(html).not.toContain("<textarea");
    expect(notes({ stored: null, state: "failed" })).toContain("Try again");
  });
  it("offers tags used on other customers that this one doesn't have yet", () => {
    const html = notes();
    expect(html).toContain("wholesale</button>");
    expect(html).not.toContain("Author</button>");
  });
});
