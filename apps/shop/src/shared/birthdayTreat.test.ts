import { expect, test } from "vitest";
import { birthdayChoice, birthdaysDue, birthdayValues } from "./birthdayTreat";

test("a treat is off until it is switched on, and odd choices go back to the usual", () => {
  expect(birthdayChoice(null)).toEqual({ enabled: false, value: 5, days: 30, send: "week" });
  expect(birthdayChoice({ enabled: true, value: -4, days: 9, send: "hour" as any })).toEqual({ enabled: true, value: 5, days: 30, send: "week" });
  expect(birthdayChoice({ enabled: true, value: 7.5, days: 14, send: "day" })).toEqual({ enabled: true, value: 7.5, days: 14, send: "day" });
});

test("a week runs Monday to Sunday, across a new year and February 29", () => {
  // 2026-12-31 is a Thursday.
  expect(birthdaysDue({ send: "week" }, "2026-12-31")).toEqual(["12-28", "12-29", "12-30", "12-31", "01-01", "01-02", "01-03"]);
  expect(birthdaysDue({ send: "week" }, "2026-12-28")).toEqual(birthdaysDue({ send: "week" }, "2027-01-03"));
  expect(birthdaysDue({ send: "day" }, "2027-02-28")).toEqual(["02-28", "02-29"]);
  expect(birthdaysDue({ send: "week" }, "2028-02-28")).toContain("02-29");
});

test("the email says what it's worth in each language", () => {
  const choice = birthdayChoice({ value: 7.5 });
  expect(birthdayValues(choice, "BDAY-1", "2027-01-23", "$")).toEqual({ code: "BDAY-1", offer: "$7.50 off", expires: "Use it by January 23." });
  expect(birthdayValues(choice, "BDAY-1", "2027-01-23", "$", true).offer).toBe("7,50 $ de rabais");
});
