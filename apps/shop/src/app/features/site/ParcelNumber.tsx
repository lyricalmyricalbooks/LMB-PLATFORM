import { useRef, useState } from "react";
import { getCopy } from "./storeCopy";

export function ParcelNumber({ number, design }: { number: string; design: any }) {
  const code = useRef<HTMLElement>(null);
  const [result, setResult] = useState<"copied" | "manual" | null>(null);
  async function copy() {
    try {
      await navigator.clipboard.writeText(number);
      setResult("copied");
    } catch {
      setResult("manual");
      const selection = window.getSelection();
      if (code.current && selection) selection.selectAllChildren(code.current);
    }
  }
  return <span className="inline-flex max-w-full flex-wrap items-center gap-x-3">
    <code ref={code} className="font-mono break-all select-all">{number}</code>
    <button type="button" onClick={copy} className="fm-track-link fm-track-mono min-h-[44px] bg-transparent border-0 p-0 cursor-pointer">
      {getCopy(design, "trackPartCopy")}<span className="sr-only"> {number}</span>
    </button>
    <span role="status">{result && getCopy(design, result === "copied" ? "trackPartCopied" : "trackPartManual")}</span>
  </span>;
}
