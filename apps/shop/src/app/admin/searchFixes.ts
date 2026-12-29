// Notes which pages' Google words the owner changed, so Marketing › Search can say whether each change brought more
// people (functions/searchFixes.js). Saving never waits for it: pages saved close together go in one message, and a
// note that can't be sent is let go. Google itself is only asked when Search is opened.
const WAIT_MS = 1500;
/** As many as the server takes in one message (functions/searchFixes.js). */
const AT_ONCE = 60;
const waiting = new Map<string, string>();
let timer: ReturnType<typeof setTimeout> | undefined;

async function send() {
  const pages = [...waiting].map(([key, name]) => ({ key, name }));
  waiting.clear(); timer = undefined;
  try {
    const { googleAnalyticsApi } = await import("./googleAnalytics");
    for (let i = 0; i < pages.length; i += AT_ONCE) await googleAnalyticsApi.noteFixes(pages.slice(i, i + AT_ONCE));
  } catch { /* only the comparison is missed */ }
}

const same = (a: unknown, b: unknown) => String(a ?? "").trim() === String(b ?? "").trim();
type Kind = "product" | "page" | "post";
const WORDS = { product: ["metaTitle", "metaDescription"], page: ["seoTitle", "metaDescription"], post: ["seoTitle", "metaDescription"] } as const;

/** Notes the page when the save changed what Google shows for it, and people can already find it there. */
export function noteSearchWords(kind: Kind, id: string, saved: Record<string, any>, was: Record<string, any> | null | undefined) {
  if (!was || (was.status || "published") !== "published" || (saved.status || "published") !== "published") return;
  if (!WORDS[kind].some((field) => field in saved && !same(saved[field], was[field]))) return;
  const name = String(saved.title || was.title || "").trim();
  if (!name || !id) return;
  waiting.set(`${kind}:${id}`, name);
  clearTimeout(timer);
  timer = setTimeout(() => void send(), WAIT_MS);
}
