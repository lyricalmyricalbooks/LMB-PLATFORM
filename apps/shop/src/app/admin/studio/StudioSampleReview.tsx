import { useEffect, useMemo, useState } from "react";
import { sampleSectionList } from "./presetContent";

// Approval belongs to the current dialog and snapshot, never to a saved theme or the shop.
export function useSampleReview(design: unknown, source: string | null, edit?: (id: string) => void) {
  const [approval, setApproval] = useState<{ design: unknown; source: string } | null>(null);
  const samples = useMemo(() => source ? sampleSectionList(design) : [], [design, source]);
  useEffect(() => { setApproval(null); }, [design, source]);
  const reset = () => setApproval(null);
  if (!source || !samples.length) return { blocked: false, review: null, reset };
  const checked = approval?.source === source && approval.design === design;
  const fr = typeof document !== "undefined" && /^fr/i.test(document.documentElement.lang);
  const review = (
    <section data-publish-samples className="studio-dialog-warn text-sm" style={{ overflowWrap: "anywhere" }}>
      <strong>{fr ? "Exemples du modèle" : "Starter samples"} · {samples.length}</strong>
      <p>{fr ? "Ces sections contiennent des exemples de texte ou d’images que votre clientèle pourrait voir." :
        "These sections contain starter words or pictures that shoppers may see."}</p>
      <ol style={{ maxHeight: "12rem", overflowY: "auto", paddingInlineStart: 18 }}>
        {samples.map(({ id, settings }, index) => {
          const text = [settings.title, settings.heading, settings.eyebrow, settings.text]
            .find((value): value is string => typeof value === "string" && !!value.trim());
          const name = text?.trim().slice(0, 90) || (fr ? "Section du modèle " : "Starter section ") + (index + 1);
          return <li key={id + ":" + index}>{edit && id ?
            <button type="button" className="underline" style={{ textAlign: "start", minHeight: 44 }} onClick={() => edit(id)}>
              {fr ? "Modifier" : "Edit"} · {name}
            </button> : name}</li>;
        })}
      </ol>
      <label style={{ display: "flex", gap: 8, alignItems: "center", minHeight: 44 }}>
        <input type="checkbox" checked={checked} onChange={e => setApproval(e.target.checked ? { design, source } : null)} />
        {fr ? "Je veux garder ces exemples dans la boutique publiée." : "I want to keep these samples on my website when I publish."}
      </label>
    </section>
  );
  return { blocked: !checked, review, reset };
}
