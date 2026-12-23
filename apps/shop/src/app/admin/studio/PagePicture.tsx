// One picture of a page or a part (pageCamera.ts): a still copy of what the shop draws, scaled to the card it sits in.
import { useEffect, useRef, useState } from "react";
import type { Snap } from "./pageCamera";

/** `fit` "top" shows the top of a page; "whole" shows all of a part, in the middle when it is shorter than the card. */
export function PagePicture({ snap, fit = "top" }: { snap: Snap | null | undefined; fit?: "top" | "whole" }) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [near, setNear] = useState(false);
  const [drawn, setDrawn] = useState(false);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => setSize({ width: el.clientWidth, height: el.clientHeight });
    measure();
    const watch = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    watch?.observe(el);
    // A long list draws only what is about to be seen.
    const seen = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); seen?.disconnect(); } }, { rootMargin: "300px" });
    if (seen) seen.observe(el); else setNear(true);
    return () => { watch?.disconnect(); seen?.disconnect(); };
  }, []);
  useEffect(() => { setDrawn(false); }, [snap?.html]);
  const scale = snap && size.width ? size.width / snap.width : 0;
  const height = !snap || !scale ? 0 : fit === "whole" ? snap.height : Math.ceil(size.height / scale);
  const top = fit === "whole" && snap ? Math.max(0, (size.height - snap.height * scale) / 2) : 0;
  return <div ref={box} className="studio-page-picture" aria-hidden="true" data-drawn={drawn || undefined} style={snap?.paper ? { background: snap.paper } : undefined}>
    {snap && scale > 0 && near && <iframe title="" tabIndex={-1} sandbox="allow-same-origin" srcDoc={snap.html} onLoad={() => setDrawn(true)}
      style={{ width: snap.width, height, top, transform: `scale(${scale})` }} />}
  </div>;
}
