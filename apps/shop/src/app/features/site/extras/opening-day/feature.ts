// A new shop's website before its first products (openingDay.ts): wrapped things in the empty places, and words for the opening
// day in the parts that still say what the starter's sample shop said. An owner's own parts are never touched.
import type { StorefrontFeature } from "../featureKit";

export default {
  id: "opening-day",
  style: {
    group: "products", after: "fitFewProducts",
    fields: [
      { key: "openingDay", label: "Wrapped things in the empty places while your shop has fewer than four products, or has never taken bookings (words: Text & labels › Before your first products)", kind: "toggle", defaultValue: true },
    ],
  },
  copy: {
    group: "Before your first products",
    fields: [
      { key: "openingTitle", label: "Opening: headline", default: "{shop} opens soon", hint: "Use {shop} for your shop's name. Shoppers see it until you change the opening of your Home page or add your first product." },
      { key: "openingLine", label: "Opening: line under it", default: "The first things are being wrapped. Leave your email and hear the moment we open.", multiline: true },
      { key: "openingLineOnly", label: "Opening: line under it while your newsletter is off", default: "The first things are being wrapped. Come back and see." },
      { key: "openingButton", label: "“Tell me when” button", default: "Tell me when", hint: "Opens a small window for an email. The address joins your newsletter list." },
      { key: "openingStartedTitle", label: "Opening once you have a product: headline", default: "The first things are here" },
      { key: "openingStartedLine", label: "Opening once you have a product: line under it", default: "More is on its way." },
      { key: "openingStartedButton", label: "Opening once you have a product: button", default: "See what's here" },
      { key: "openingRowOne", label: "First row of products: title", default: "On its way" },
      { key: "openingRowStarted", label: "First row once you have a product: title", default: "Here now, and on its way" },
      { key: "openingRowTwo", label: "Second row of products: title", default: "Nearly ready" },
      { key: "openingPicture", label: "Picture between the rows", default: "Worth the wait" },
      { key: "openingPictureTwo", label: "Picture between the rows: second", default: "Almost there" },
      { key: "openingShop", label: "Shop page: title", default: "Opening soon" },
      { key: "openingNames", label: "Large words, one for each picture", default: "We open very soon", hint: "Used by websites that open with four large words." },
      { key: "openingBands", label: "Large words, one for each colour", default: "Good things take time", hint: "Used by websites made of four bands of colour." },
      { key: "openingCards", label: "Words under the wrapped things, one on each line", default: "Being wrapped\nOn its way\nNot long now\nWorth the wait\nAlmost there\nNearly ready\nJust a bit\nAny day now\nVery soon", multiline: true },
      { key: "openingStepsTitle", label: "What happens next: title", default: "What's next" },
      { key: "openingSteps", label: "What happens next: one step on each line", default: "Now: We wrap the first things.\nSoon: The doors open.\nThen: You hear about it first.\nAfter: New things, all year.", multiline: true, hint: "A short word, a colon and what happens." },
      { key: "openingSignLine", label: "Websites that take bookings: line under the headline", default: "The last things are going in. Leave your email and hear the moment you can book.", multiline: true, hint: "Shoppers see it until you first take bookings." },
      { key: "openingSignLineOnly", label: "Websites that take bookings: the same line while your newsletter is off", default: "The last things are going in. Come back and see." },
      { key: "openingSignTitle", label: "Sign in the price list's place: title", default: "Booking opens soon" },
      { key: "openingSignSteps", label: "Sign in the price list's place: one step on each line", default: "Now: We are getting the place ready.\nSoon: The price list goes up and booking opens.\nThen: You hear about it first.", multiline: true, hint: "A short word, a colon and what happens." },
      { key: "openingBoxTitle", label: "“Tell me when” window: title", default: "Be the first to see it" },
      { key: "openingBoxLine", label: "“Tell me when” window: line", default: "Leave your email and we'll write when we open.", multiline: true },
      { key: "openingBoxClose", label: "“Tell me when” window: close (read aloud)", default: "Close" },
    ],
  },
} satisfies StorefrontFeature;
