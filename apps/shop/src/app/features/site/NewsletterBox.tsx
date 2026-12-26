import { openEdge, openFace } from "./buttonStyleEverywhere";
import { footerSignupLarge } from "./footerStyle";
import { useState } from "react";
import { m } from "motion/react";
import { Send } from "lucide-react";
import { getCopy } from "./storeCopy";
import { isEmailAddress, subscribeNewsletter } from "./newsletterSignup";
import { regionProps } from "./storefrontRegions";
import { WelcomeLine } from "./WelcomeLine";

// ──────────────────────────────
// The newsletter box: under every page but home, or inside the footer when the footer design is "card" (Larder's
// Berry Market design, 30 November 2026). Words in Text & labels › Newsletter; hidden by Style › hideNewsletter.
// ──────────────────────────────
/** `footerLook`: the footer's own sign-up (footerSignupCss) draws the button, so it takes no inline colours. */
export function NewsletterBox({ design, inFooter = false, footerLook = false }: { design?: any; inFooter?: boolean; footerLook?: boolean }) {
  const signupFirst = footerLook && footerSignupLarge(design);
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");

  const buttonBg = design?.buttonColor || design?.primaryColor || "#ffffff";
  const buttonText = design?.buttonTextColor || "#100f0d";
  const buttonRadius = Math.max(0, Math.min(999, design?.buttonRadius ?? 999));
  const buttonStyle = design?.buttonStyle || "solid";
  const buttonUppercase = design?.buttonUppercase ?? true;
  const buttonShadow = design?.buttonShadow ?? true;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isEmailAddress(email)) { setStatus("error"); return; }
    setStatus("loading");
    try {
      await subscribeNewsletter(email, "website-footer");
      setStatus("success");
      setEmail("");
    } catch {
      setStatus("error");
    }
  };

  return (
    <div {...regionProps("newsletterPanel")} data-studio-target="style:catalogElements|copy:Newsletter" data-studio-label="Newsletter box" className={inFooter ? "fm-footer-signup space-y-5 text-left" : "py-16 border-t border-white/10 text-center space-y-6"}>
      <div className="space-y-3">
        <h3 {...regionProps("newsletterHeading")} className="text-lg font-bold tracking-tight">{getCopy(design, "newsletterHeading")}</h3>
        <WelcomeLine design={design} />
        <p {...regionProps("newsletterText")} className={`text-white/40 text-xs tracking-widest max-w-sm ${inFooter ? "" : "mx-auto"}`} data-empty={String(getCopy(design, "newsletterText") ?? "").trim() ? undefined : ""}>
          {getCopy(design, "newsletterText")}
        </p>
      </div>
      {status === "success" ? (
        <m.p {...regionProps("newsletterStatus")}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-[10px] tracking-[0.4em] text-white/60 uppercase"
        >
          {getCopy(design, "newsletterSuccess")}
        </m.p>
      ) : (
        <form {...regionProps("newsletterForm")} onSubmit={handleSubmit} className={`flex gap-2 max-w-sm ${inFooter ? "" : "mx-auto"}`}>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={getCopy(design, "newsletterPlaceholder")}
            required
            style={{ borderRadius: buttonRadius }}
            className="min-w-0 flex-1 bg-white/5 border border-white/10 px-5 py-3 text-xs text-white placeholder-white/30 outline-none focus:border-white/30 transition-all"
          />
          <button {...regionProps("newsletterButton")}
            type="submit"
            disabled={status === "loading"}
            className={`fm-newsletter-btn px-5 py-3 ${signupFirst ? "" : "text-[10px]"} font-bold tracking-widest transition-all disabled:opacity-50 flex shrink-0 items-center gap-2 whitespace-nowrap hover:scale-[1.02] ${
              buttonShadow ? "shadow-xl" : ""
            } ${buttonUppercase ? "uppercase" : ""}`}
            style={footerLook ? undefined : {
              backgroundColor: buttonStyle === "solid" ? buttonBg : openFace(design),
              color: buttonStyle === "solid" ? buttonText : buttonBg,
              border: buttonStyle !== "solid" ? openEdge(design, buttonBg) : "none",
              borderRadius: buttonRadius,
            }}
          >
            {design?.buttonIcons !== false && <Send size={12} />}
            {getCopy(design, status === "loading" ? "newsletterLoading" : "newsletterButton")}
          </button>
        </form>
      )}
      {status === "error" && (
        <p {...regionProps("newsletterStatus")} className="text-red-400 text-[10px] tracking-widest">{getCopy(design, "newsletterError")}</p>
      )}
    </div>
  );
}
