import { describe, expect, it } from "vitest";
import { addedTo, cleanReplies, filledReply, followOrderLine, MAX_REPLIES } from "./savedReplyRules";
import { reviewReplies } from "./reviewReplies";

describe("saved replies", () => {
  it("drops anything malformed and keeps no more than the most", () => {
    expect(cleanReplies("not json")).toEqual([]);
    expect(cleanReplies([{ id: "a", name: "Hours", body: "11 to 6" }, { id: "a", name: "Twice", body: "x" }, { id: "b", name: "", body: "x" }, null])).toEqual([{ id: "a", name: "Hours", body: "11 to 6" }]);
    expect(cleanReplies(Array.from({ length: 80 }, (_, i) => ({ id: `r${i}`, name: "n", body: "b" })))).toHaveLength(MAX_REPLIES);
  });
  it("greets by first name, or says Hello with none", () => {
    expect(filledReply("Hi {name},\n\nThanks.", "Ada Moreau")).toBe("Hi Ada,\n\nThanks.");
    expect(filledReply("Hi {name},\n\nThanks {name}.", "")).toBe("Hello,\n\nThanks.");
  });
  it("adds under what is typed and never links an order without its private link", () => {
    expect(addedTo("Hello ", "More")).toBe("Hello\n\nMore");
    expect(addedTo(" ", "More")).toBe("More");
    expect(followOrderLine({ id: "o1", orderId: "1001" }, "https://shop.example")).toBeNull();
    expect(followOrderLine({ id: "o1", orderId: "1001", trackingKey: "k" }, "https://shop.example")).toContain("order 1001 here: https://shop.example/track?");
  });
  it("starts a review reply to fit its stars, and greets only a real name", () => {
    expect(reviewReplies({ rating: 5, authorName: "Ada M" })[0].body).toContain("Thank you, Ada!");
    expect(reviewReplies({ rating: 1, authorName: "Anonymous" }).every((r) => !r.body.includes("Anonymous") && !/ ,/.test(r.body))).toBe(true);
    expect(reviewReplies({ rating: 3 })).toHaveLength(3);
  });
});
