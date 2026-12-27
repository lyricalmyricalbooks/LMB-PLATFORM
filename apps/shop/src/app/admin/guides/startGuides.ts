// The guides on a new shop's first pages (27 December 2026): "Show me how" on each one, and the tour from Home's strip. The
// same runner and look as every other guide (GuideRunner.tsx), but they stay on the page they start on.
import { TOUR, type Guide } from "./guides";

export type StartGuideId = "tour" | "product" | "service" | "hours" | "pay";
const at = (part: string) => [`[data-start-part="${part}"]`];
const save = (title: string, text: string) => ({ title, text, at: ["[data-wizard-primary]"] });

export const START_GUIDES: Record<StartGuideId, Guide> = {
  // Today's tour with one more stop, which hands over to whatever is next.
  tour: { ...TOUR, id: "start-tour", tone: "lilac", stops: [...TOUR.stops, { title: "Now start anywhere", text: "Pick whichever of these you feel like doing.", at: ["[data-start-next]"] }] },
  product: { id: "start-product", name: "Add a product", tone: "lilac", art: "bag", page: "", answers: [], stops: [
    { title: "Start with a photo", text: "One clear picture is plenty. No photo yet? Use a drawing for now.", at: at("photo") },
    { title: "Name it", text: "What shoppers will call it.", at: at("name") },
    { title: "Set the price", text: "Then say how many you have.", at: at("price") },
    save("Put it in your shop", "Your shop is private, so only you see it until you open."),
  ] },
  service: { id: "start-service", name: "Add a service", tone: "lilac", art: "calendar", page: "", answers: [], stops: [
    { title: "Name it", text: "What people will ask for.", at: at("name") },
    { title: "Length and price", text: "These decide which times people are offered.", at: at("price") },
    save("Put it in your shop", "You can add more services at any time."),
  ] },
  hours: { id: "start-hours", name: "Set your hours", tone: "lilac", art: "clock", page: "", answers: [], stops: [
    { title: "Pick your days", text: "Press a day to switch it on or off.", at: [".rp-stage-days"] },
    { title: "Set your hours", text: "People are only offered times inside these.", at: [".rp-stage-hours .rp-stage-cols"] },
    save("Save it", "Breaks and days off can come later."),
  ] },
  pay: { id: "start-pay", name: "Get paid", tone: "lilac", art: "bank", page: "", answers: [], stops: [
    { title: "Have these nearby", text: "Stripe asks for them on its own page.", at: at("need") },
    save("Go to Stripe", "You come straight back here when it is done."),
  ] },
};

/** Home and the short pages ask the admin's frame (Dashboard.tsx) to run one. */
export const GUIDE_ASKED_EVENT = "rp-guide-asked";
export const askGuide = (guide: Guide) => { window.dispatchEvent(new CustomEvent<Guide>(GUIDE_ASKED_EVENT, { detail: guide })); };
