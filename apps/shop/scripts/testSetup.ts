// Runs before every test file (vite.config.ts › test.setupFiles). A page a test opens with createRoot and never closes goes
// on working after the file is done; when the browser stand-in is then taken away, React's next step stops the whole run
// with "window is not defined" although every test passed. So whatever is still open is closed when the file ends.
import { afterAll, vi } from "vitest";
import type { Root } from "react-dom/client";

const open = new Set<Root>();

vi.mock("react-dom/client", async (original) => {
  const real = await original<typeof import("react-dom/client")>();
  const createRoot: typeof real.createRoot = (...args) => {
    const root = real.createRoot(...args), unmount = root.unmount.bind(root);
    root.unmount = () => { open.delete(root); unmount(); };
    open.add(root);
    return root;
  };
  return { ...real, createRoot, default: { ...real, createRoot } };
});

export async function closeOpenPages() {
  if (!open.size) return;
  const { act } = await import("react");
  vi.useRealTimers();
  await act(async () => { for (const root of [...open]) root.unmount(); });
}
afterAll(closeOpenPages);
