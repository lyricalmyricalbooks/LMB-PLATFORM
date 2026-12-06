// Password pages (plan "Studio to Shopify/Squarespace level", phase 5, 2 December 2026). A page Studio marks "Ask for a
// password" is saved with status "password", which no rule lets a shopper read, so it never reaches the site snapshot.
// When /page/<slug> finds no published page, PageView asks the server (functions/pagePasswords.js): anyone gets its
// title and the password box below; the right password gets its words. The password typed is kept for this tab only, so
// moving around the shop and coming back doesn't ask again. Words are Text & labels › Custom pages & 404.
import { useEffect, useState, type FormEvent } from "react";
import { functionFetch } from "../../lib/functionsBase";
import { getCopy } from "./storeCopy";
import { regionProps } from "./storefrontRegions";

export type PasswordPage = { id: string; slug: string; title: string; body: string; seoTitle?: string; metaDescription?: string; status: "password" };
export type PasswordPageAnswer =
  | { state: "idle" | "asking" | "none" }
  | { state: "open"; page: PasswordPage }
  | { state: "locked"; title: string; problem: "" | "wrong" | "tooMany" | "failed"; tryPassword: (password: string) => Promise<void> };

/** Whether the public list of password pages (settings/website.passwordPages: page id → address) has this address. */
export function isPasswordPage(listed: unknown, slug: string | undefined): boolean {
  if (!slug || !listed || typeof listed !== "object") return false;
  return Object.values(listed as Record<string, unknown>).some((s) => s === slug);
}

const KEPT = "fm-page-password:";
function keptPassword(slug: string): string {
  try { return sessionStorage.getItem(KEPT + slug) || ""; } catch { return ""; }
}
function keepPassword(slug: string, password: string) {
  try { if (password) sessionStorage.setItem(KEPT + slug, password); else sessionStorage.removeItem(KEPT + slug); } catch { /* private window: asks again next time */ }
}

async function ask(slug: string, password: string): Promise<{ status: number; data: any }> {
  const locale = typeof document !== "undefined" ? document.documentElement.lang || "" : "";
  const response = await functionFetch("validateDiscountCode", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "pagePassword", locale, slug, password }) });
  return { status: response.status, data: await response.json().catch(() => ({})) };
}

/** Asks once per slug while `ask` is true (no published page here). */
export function usePasswordPage(slug: string | undefined, enabled: boolean): PasswordPageAnswer {
  const [answer, setAnswer] = useState<{ slug?: string; state: "idle" | "asking" | "none" | "open" | "locked"; page?: PasswordPage; title?: string; problem?: "" | "wrong" | "tooMany" | "failed" }>({ state: "idle" });
  const settle = (s: string, status: number, data: any, typed: string) => {
    const page = data?.page || {};
    if (status === 404) { setAnswer({ slug: s, state: "none" }); return; }
    if (status === 200 && data?.locked === false) {
      keepPassword(s, typed);
      setAnswer({ slug: s, state: "open", page: { id: String(page.id || ""), slug: s, title: String(page.title || ""), body: String(page.body || ""), seoTitle: page.seoTitle || "", metaDescription: page.metaDescription || "", status: "password" } });
      return;
    }
    if (status === 200 && data?.wrong) keepPassword(s, "");
    const problem = status === 429 ? "tooMany" : status !== 200 ? "failed" : data?.wrong && typed ? "wrong" : "";
    setAnswer(a => ({ slug: s, state: "locked", title: String(page.title || a.title || ""), problem }));
  };
  useEffect(() => {
    if (!enabled || !slug) { setAnswer({ state: "idle" }); return; }
    let live = true;
    setAnswer({ state: "asking", slug });
    const typed = keptPassword(slug);
    ask(slug, typed).then(({ status, data }) => { if (live) settle(slug, status, data, typed); })
      .catch(() => { if (live) setAnswer({ slug, state: "none" }); });
    return () => { live = false; };
  }, [slug, enabled]);
  if (answer.slug !== slug && answer.state !== "idle") return { state: "asking" };
  if (answer.state === "open" && answer.page) return { state: "open", page: answer.page };
  if (answer.state === "locked") {
    return {
      state: "locked", title: answer.title || "", problem: answer.problem || "",
      tryPassword: async (password: string) => {
        if (!slug) return;
        try { const { status, data } = await ask(slug, password); settle(slug, status, data, password); }
        catch { setAnswer(a => ({ ...a, problem: "failed" })); }
      },
    };
  }
  return { state: answer.state === "open" ? "asking" : answer.state };
}

/** The password box under a locked page's title. */
export function PasswordPageBox({ design, answer }: { design: any; answer: Extract<PasswordPageAnswer, { state: "locked" }> }) {
  const c = (key: string) => getCopy(design, key);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!password.trim() || busy) return;
    setBusy(true);
    await answer.tryPassword(password);
    setBusy(false);
  };
  const problem = answer.problem ? c({ wrong: "passwordPageWrong", tooMany: "passwordPageTooMany", failed: "passwordPageFailed" }[answer.problem]) : "";
  return (
    <section {...regionProps("passwordPageBox")} className="fm-password-page" aria-labelledby="fm-password-page-heading">
      <h2 id="fm-password-page-heading">{c("passwordPageHeading")}</h2>
      <p>{c("passwordPageText")}</p>
      <form onSubmit={submit} className="fm-password-page-form">
        <label htmlFor="fm-page-password">{c("passwordPageLabel")}</label>
        <div className="fm-password-page-row">
          <input id="fm-page-password" type="password" autoComplete="current-password" maxLength={100} value={password}
            onChange={e => setPassword(e.target.value)} aria-invalid={answer.problem === "wrong" || undefined} aria-describedby={problem ? "fm-page-password-problem" : undefined} />
          <button type="submit" className="fm-btn" disabled={busy || !password.trim()}>{c("passwordPageButton")}</button>
        </div>
        {problem && <p id="fm-page-password-problem" role="alert" className="fm-password-page-problem">{problem}</p>}
      </form>
    </section>
  );
}

/** The box's look: the page's own text colour and the shop's accent, no fixed colours. */
export const PASSWORD_PAGE_CSS = [
  ".fm-password-page{max-width:560px;width:calc(100% - 32px);box-sizing:border-box;margin:8px auto 64px;padding:28px;border:1px solid rgba(var(--fg-rgb),.25);border-radius:var(--card-radius, 16px);display:grid;gap:14px;}",
  ".fm-password-page h2{margin:0;font-size:24px;line-height:1.25;font-weight:700;}",
  ".fm-password-page p{margin:0;font-size:16px;line-height:1.6;opacity:.85;}",
  ".fm-password-page-form{display:grid;gap:8px;}",
  ".fm-password-page-form label{font-size:14px;font-weight:600;}",
  ".fm-password-page-row{display:flex;flex-wrap:wrap;gap:10px;}",
  ".fm-password-page-row input{flex:1 1 220px;min-height:48px;padding:12px 16px;border-radius:12px;border:1px solid rgba(var(--fg-rgb),.45);background:var(--bg-color);color:inherit;font:inherit;}",
  ".fm-password-page-row input:focus{outline:none;border-color:var(--accent, currentColor);box-shadow:0 0 0 3px rgba(var(--accent-rgb, var(--fg-rgb)),.15);}",
  ".fm-password-page-row button{min-height:48px;padding:0 24px;border:0;border-radius:var(--btn-radius, 999px);background:var(--btn-bg, var(--accent, currentColor));color:var(--btn-text, var(--bg-color));font-weight:600;cursor:pointer;}",
  ".fm-password-page-row button:disabled{opacity:.6;cursor:default;}",
  ".fm-password-page .fm-password-page-problem{color:var(--danger, #b4271a);font-size:14px;font-weight:600;opacity:1;}",
].join("\n");
