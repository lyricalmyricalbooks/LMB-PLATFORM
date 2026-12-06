import { useState } from "react";
import { Globe } from "lucide-react";
import { resolveShopperLanguage, saveShopperLanguage } from "../features/site/bilingualStorefront";
import { getCopy } from "../features/site/storeCopy";
import type { ShopLanguage } from "../features/site/shopLanguage";

export function LanguageSwitcher({ design, onChange }: { design?: any; onChange?: (lang: ShopLanguage) => void }) {
  const [lang, setLang] = useState<ShopLanguage>(() => resolveShopperLanguage({ design }));

  const toggle = (next: ShopLanguage) => {
    const saved = saveShopperLanguage(next);
    setLang(saved);
    onChange?.(saved);
  };

  return (
    <div
      role="group"
      aria-label={getCopy(design, "siteLangSwitcherAria")}
      className="inline-flex items-center gap-1 rounded-full border border-current/15 px-2.5 py-1 text-[10px] font-bold tracking-widest uppercase"
    >
      <Globe size={11} aria-hidden="true" className="opacity-60 mr-0.5" />
      <button
        type="button"
        aria-pressed={lang === "en"}
        onClick={() => toggle("en")}
        className={`px-1.5 py-0.5 rounded-full transition-opacity ${lang === "en" ? "opacity-100 underline underline-offset-4" : "opacity-50 hover:opacity-80"}`}
      >
        {getCopy(design, "siteLangEn")}
      </button>
      <span aria-hidden="true" className="opacity-30">/</span>
      <button
        type="button"
        aria-pressed={lang === "fr"}
        onClick={() => toggle("fr")}
        className={`px-1.5 py-0.5 rounded-full transition-opacity ${lang === "fr" ? "opacity-100 underline underline-offset-4" : "opacity-50 hover:opacity-80"}`}
      >
        {getCopy(design, "siteLangFr")}
      </button>
    </div>
  );
}
