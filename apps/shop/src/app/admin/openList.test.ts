import { describe, expect, it } from "vitest";
import { lookName, openRows, rowsLeft, wizardStepStates } from "./openList";
import { runSteps } from "./startRun";
import { openButtonLabel } from "./launchCheck";

const facts = { email: "owner@example.com", name: "Moth Press", country: "Canada", look: "aurel", lookStyle: "cobalt", provider: "stripe" as const };

describe("the one list on Home (sign-up to open shop plan, move 4)", () => {
  it("starts with the account and the name done, then the run's steps with details and shipping split 1-to-1", () => {
    const rows = openRows(runSteps("stripe"), "bring", { ...facts });
    expect(rows.map((r) => [r.id, r.state])).toEqual([
      ["account", "done"], ["name", "done"], ["offer", "done"], ["look", "done"], ["bring", "now"], ["payments", "next"], ["details", "next"], ["shipping", "next"],
    ]);
    expect(rows[0].detail).toBe("Signed in as owner@example.com");
    expect(rows[1].detail).toBe("Moth Press · Canada");
    expect(rows[3].detail).toBe("Aurel, in Cobalt. Change it anytime on Online store.");
    expect(rowsLeft(rows)).toBe(4);
  });

  it("tracks contact and shipping independently", () => {
    const steps = runSteps(null);
    expect(openRows(steps, "details").find((r) => r.id === "details")?.state).toBe("now");
    expect(openRows(steps, "details").find((r) => r.id === "shipping")?.state).toBe("next");
    expect(openRows(steps, "shipping").find((r) => r.id === "details")?.state).toBe("done");
    expect(openRows(steps, "shipping").find((r) => r.id === "shipping")?.state).toBe("now");
    expect(openRows(steps, "final").every((r) => r.state === "done")).toBe(true);
    expect(rowsLeft(openRows(steps, "final"))).toBe(0);
  });

  it("has no Get paid row on a shop's own keys, and a services shop has no shipping row", () => {
    expect(openRows(runSteps(null), "look").map((r) => r.id)).not.toContain("payments");
    const services = openRows(runSteps("square", true), "payments", { provider: "square" });
    expect(services.map((r) => r.id)).toEqual(["account", "name", "offer", "look", "services", "payments", "details"]);
    expect(services.find((r) => r.id === "payments")?.detail).toContain("Square");
    expect(services.find((r) => r.id === "details")?.title).toBe("Contact and policies");
  });

  it("computes independent wizardStepStates for done, skipped, and todo steps", () => {
    const states = wizardStepStates(
      runSteps("stripe"),
      {
        offer: { at: "t" },
        welcome: { theme: "aurel", at: "t" },
        bring: { at: "t", skipped: true },
        payments: { at: "t", skipped: true },
        details: { at: "t" },
      },
      { design: { showUnderConstruction: true } },
    );
    expect(states.map((s) => [s.id, s.state])).toEqual([
      ["offer", "done"],
      ["look", "done"],
      ["bring", "skipped"],
      ["payments", "skipped"],
      ["details", "done"],
      ["shipping", "todo"],
      ["final", "todo"],
    ]);
  });

  it("names What you offer: a question while it is next, the answer once done", () => {
    expect(openRows(runSteps(null), "offer")[2]).toMatchObject({ id: "offer", state: "now", title: "Tell us what you offer" });
    expect(openRows(runSteps(null), "look", { offer: "A product shop." })[2]).toMatchObject({ state: "done", detail: "A product shop." });
  });

  it("reads a look's id as its name", () => {
    expect(lookName("press-marquee")).toBe("Marquee");
    expect(lookName("aurel")).toBe("Aurel");
    expect(lookName("")).toBe("");
  });

  it("the top bar counts the list's rows while the run is on, and Ready to sell otherwise", () => {
    expect(openButtonLabel(5, 3)).toBe("Open · 3 to go");
    expect(openButtonLabel(5, null)).toBe("Open to shoppers · 5 steps");
    expect(openButtonLabel(0, null)).toBe("Open to shoppers");
    expect(openButtonLabel(2, 0)).toBe("Open to shoppers");
  });
});
