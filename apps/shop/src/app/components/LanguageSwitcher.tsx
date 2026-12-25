// The shopper's language, for a shop that offers more than its own (features/site/siteLanguage.ts). Each language is
// named in its own words, so someone who can't read this page still finds theirs. Header, phone menu and footer share it.
import { ChevronDown, Globe } from "lucide-react";
import { getCopy } from "../features/site/storeCopy";
import { LANGUAGE_NAMES, type ShopLanguage } from "../../shared/shopLanguages";
import { offeredLanguages, readingLanguage, shopLanguageOf } from "../features/site/shopLanguage";
import { chooseLanguage } from "../features/site/siteLanguage";

export function LanguageSwitcher({ design, footer = false }: { design?: any; footer?: boolean }) {
  const langs = offeredLanguages(design);
  if (langs.length < 2) return null;
  return (
    <label data-fm-language="" className={footer
      ? "fm-footer-icon relative inline-flex items-center gap-1.5 border border-white/30 py-1.5 pl-2 text-[11px] text-white/80 hover:text-white"
      : "relative flex items-center gap-1.5 rounded-full border border-current/[0.05] bg-current/[0.05] py-1.5 pl-3 text-current opacity-80 transition-all hover:bg-current/[0.1] hover:opacity-100"}>
      <Globe size={footer ? 12 : 11} aria-hidden="true" className="opacity-60" />
      <select value={readingLanguage(design)} onChange={(e) => chooseLanguage(e.target.value as ShopLanguage, shopLanguageOf(design))}
        aria-label={getCopy(design, "siteLangSwitcherAria")}
        className={`cursor-pointer appearance-none border-none bg-transparent pr-6 text-current outline-none focus-visible:underline ${footer ? "text-[11px]" : "text-[10px] font-bold"}`}>
        {langs.map((lang) => <option key={lang} value={lang} lang={lang} className="bg-[var(--surface,#050508)] text-[var(--text-color,#fff)]">{LANGUAGE_NAMES[lang]}</option>)}
      </select>
      <ChevronDown size={10} aria-hidden="true" className="pointer-events-none absolute right-2.5 opacity-50" />
    </label>
  );
}
