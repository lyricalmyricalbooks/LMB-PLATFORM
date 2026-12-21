
import { billingChoices, billingDestination } from "./billingNavigation.js";
import { test as navigationCase } from "node:test";
import { deepStrictEqual as sameChoices } from "node:assert";

navigationCase("billing switcher disambiguates names and keeps staff out of owner choices", () => {
  sameChoices(billingChoices([
    { shopId: "east", pressName: "Studio", role: "owner" },
    { shopId: "west", pressName: "Studio", role: "owner" },
    { shopId: "north", pressName: "Books", role: "staff" },
  ]), [{ id: "east", label: "Studio · east" }, { id: "west", label: "Studio · west" }]);
});

navigationCase("billing switch carries only the viewing section and language", () => {
  sameChoices(billingDestination("a & b", "#export-review", true), "/account/billing?shop=a+%26+b&lang=fr#export-review");
  sameChoices(billingDestination("west", "#invoice-title", true), "/account/billing?shop=west&lang=fr#invoice-title");
  sameChoices(billingDestination("west", "#cancel-card", false), "/account/billing?shop=west&lang=en");
});
