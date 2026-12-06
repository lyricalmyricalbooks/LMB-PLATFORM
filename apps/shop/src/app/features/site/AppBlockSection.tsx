// Sandboxed App Block section (code plan 26.6): renders an approved installed app's widget inside a sandboxed iframe
// on storefront pages. Never mounts on /checkout or /admin so payments and admin actions stay isolated.
import { useLocation } from "react-router";

export function AppBlockSection({
  src,
  title = "App widget",
  height = 240,
}: {
  src?: string;
  title?: string;
  height?: number;
}) {
  const { pathname } = useLocation();
  if (/\/(checkout|admin)(\/|$)/.test(pathname)) return null;
  const cleanSrc = String(src || "").trim();
  if (!cleanSrc.startsWith("https://")) return null;
  const safeHeight = Math.max(80, Math.min(900, Math.round(Number(height) || 240)));

  return (
    <div className="w-full overflow-hidden rounded-xl border" style={{ borderColor: "var(--hair, currentColor)" }}>
      <iframe
        src={cleanSrc}
        title={title}
        sandbox="allow-scripts allow-forms"
        loading="lazy"
        style={{ width: "100%", height: `${safeHeight}px`, border: 0 }}
      />
    </div>
  );
}
