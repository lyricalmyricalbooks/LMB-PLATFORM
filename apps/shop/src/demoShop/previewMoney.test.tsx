// @vitest-environment jsdom
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi, afterEach } from "vitest";
import { CurrencyProvider, useCurrency } from "../app/CurrencyContext";

function Price() {
  const { currency, formatPrice, formatBookPrice } = useCurrency();
  return <span>{currency}|{formatPrice(24)}|{formatBookPrice({ retailPrice: 24 })}</span>;
}

describe("sample shop display currency", () => {
  afterEach(() => vi.unstubAllGlobals());
  for (const language of ["fr", "en"]) for (const currency of ["CAD", "USD"]) {
    it(language + " previews keep the sample price in " + currency, () => {
      vi.stubGlobal("__studioPreviewOnly", true);
      vi.stubGlobal("__studioPreviewState", { demoCurrency: currency, settings: { design: { language } } });
      const output = renderToStaticMarkup(<CurrencyProvider><Price /></CurrencyProvider>);
      expect(output).toContain(currency + "|");
      // The way shops write a price: "$24", never "CAD 24.00".
      expect(output.replace(/\u00a0/g, " ").split(language === "fr" ? "24 $" : "$24")).toHaveLength(3);
      expect(output.split(currency)).toHaveLength(2);
    });
  }
});
