// @vitest-environment jsdom
import { expect, it } from "vitest";
import { act, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { closeOpenPages } from "./testSetup";

it("closes a page a test left open, once", async () => {
  let closed = 0;
  const Page = () => { useEffect(() => () => { closed += 1; }, []); return <p>open</p>; };
  await act(async () => { createRoot(document.createElement("div")).render(<Page />); });
  expect(closed).toBe(0);
  await closeOpenPages();
  await closeOpenPages();
  expect(closed).toBe(1);
});
