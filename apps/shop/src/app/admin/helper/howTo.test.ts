import { describe, expect, it } from "vitest";
import { articlesFor } from "@help/articles.js";
import { howTo } from "./howTo";

const list = articlesFor("both", "clothing", "products");

describe("how-to questions in the chat", () => {
  it.each([
    ["How do I set shipping prices?", "shipping"],
    ["how do i refund an order", "refund-order"],
    ["Can I make a discount code?", "discounts"],
    ["How do I add a product?", "add-a-book"],
    ["how can i change my web address", "own-address"],
  ])("answers %s from the help articles", (words, id) => {
    expect(howTo(list, words)?.id).toBe(id);
  });

  it.each([
    "Start a sale on tote bags",
    "Change the price of the blue mug to 20",
    "How many orders came in this week?",
    "what are my best sellers",
    "What do I still have to do before I can open?",
    "what is left to do",
    "Where is order 1042?",
    "what is the weather like on mars",
  ])("leaves %s to the helper", (words) => {
    expect(howTo(list, words)).toBeNull();
  });
});
