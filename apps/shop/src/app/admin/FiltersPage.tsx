// Products › Filters (24 December 2026): what shoppers can narrow the shop by. The page fills itself from the products
// (features/site/catalogFilters.ts, the same rules the shop uses), so a new shop has working filters without opening it.
// The owner switches one off, renames it, moves it, or puts a shade under another colour. Saved by
// adminApi.saveShopFilters (settings/website.shopFilters); only what the owner changed is kept.
import { useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ExternalLink, Palette } from "lucide-react";
import toast from "react-hot-toast";
import "./filters.css";
import { adminApi } from "./api";
import { EmptyState, ErrorState, LoadingState, PageActions, PrimaryButton, SaveBar, SecondaryButton, SectionCard } from "./riso/components";
import { MoreMenu } from "./riso/calm";
import { openInDesigner } from "./studioBridge";
import { FILTER_NAME_MAX, NO_FILTER_SETTINGS, filterRowsIn, priceBounds, shadesIn, shopFilterSettings, type FilterRow, type ShopFilterSettings } from "../features/site/catalogFilters";
import { COLOUR_GROUPS, OWN_NAME, groupDot, isColourGroup, shadeKey } from "../features/site/colourGroups";
import { filterLabels } from "../features/site/FilterGroups";
import { getPublishedBooks } from "../features/site/selectors";
import { MONEY_SIGN, amountText } from "./moneySign";
import { productCount } from "./collections";
import { useShopWords } from "./shopWords";
import { isExampleProduct } from "./exampleProducts";

const SHADES_FIRST = 12;
const without = <T,>(record: Record<string, T>, key: string) => Object.fromEntries(Object.entries(record).filter(([k]) => k !== key)) as Record<string, T>;

/** What is saved: names left blank or as they were go back to following the products. */
export function tidyFilters(draft: ShopFilterSettings, items: any[], design: any): ShopFilterSettings {
  const { rowName } = filterLabels(design, []);
  const usual = new Map(filterRowsIn(items, { ...draft, names: {} }).map((r) => [r.key, rowName(r.key, r.name)]));
  return shopFilterSettings({ ...draft, names: Object.fromEntries(Object.entries(draft.names).filter(([key, name]) => name.trim() && name.trim() !== usual.get(key))) });
}

export default function Filters({ onOpenProducts }: { onOpenProducts?: () => void }) {
  const w = useShopWords();
  const [loaded, setLoaded] = useState<{ items: any[]; design: any; saved: ShopFilterSettings } | null>(null);
  const [failed, setFailed] = useState(false);
  const [draft, setDraft] = useState<ShopFilterSettings>(NO_FILTER_SETTINGS);
  const [saving, setSaving] = useState(false);
  const [on, setOn] = useState(true);

  const load = async () => {
    setFailed(false);
    try {
      const [all, settings] = await Promise.all([adminApi.getAllBooks(), adminApi.getPublicSettings()]);
      const design = (settings as any)?.design;
      const look = { ...design, ...design?.storefront };
      const saved = shopFilterSettings((settings as any)?.shopFilters);
      setLoaded({ items: getPublishedBooks((all || []) as any[]).filter((b: any) => !isExampleProduct(b)), design: look, saved });
      setDraft(saved);
      setOn(look.showCatalogControls ?? look.catalogLayoutStyle === "modern");
    } catch { setFailed(true); }
  };
  useEffect(() => { void load(); }, []);

  if (failed) return <ErrorState title="Couldn't load your filters" description="Check your connection and try again." onRetry={() => void load()} />;
  if (!loaded) return <LoadingState label="Loading filters…" />;

  const { items, design, saved } = loaded;
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  const save = async () => {
    setSaving(true);
    try {
      const next = await adminApi.saveShopFilters(tidyFilters(draft, items, design));
      setLoaded({ ...loaded, saved: next });
      setDraft(next);
      toast.success("Filters saved. Shoppers see them now.");
    } catch { toast.error("Couldn't save your filters. Check your connection and try again."); }
    finally { setSaving(false); }
  };
  const turnOn = async () => {
    try { await adminApi.turnOnShopFilters(); setOn(true); toast.success("Filters are on. Shoppers see them now."); }
    catch { toast.error("Couldn't turn filters on. Check your connection and try again."); }
  };

  return (
    <div className="fl-page">
      <PageActions>
        <MoreMenu actions={[{ label: "Design shop page", icon: <Palette size={16} aria-hidden />, onSelect: () => openInDesigner({ templateId: "storefront", leftTab: "sections" }) }]} />
        {on && <a className="rp-btn rp-btn-secondary" href={`${import.meta.env.BASE_URL || "/"}collections/all`} target="_blank" rel="noreferrer"><ExternalLink size={16} aria-hidden /> View on website</a>}
      </PageActions>
      {!on && (
        <div className="fl-off" role="status">
          <div><strong>Your website doesn't show filters yet</strong><p>Turn them on and shoppers can search, sort and filter your shop page.</p></div>
          <PrimaryButton onClick={() => void turnOn()}>Turn on filters</PrimaryButton>
        </div>
      )}
      <FilterEditor items={items} design={design} draft={draft} setDraft={setDraft} w={w} onOpenProducts={onOpenProducts} />
      <SaveBar dirty={dirty} saving={saving} onSave={() => void save()} onDiscard={() => setDraft(saved)} />
    </div>
  );
}

function FilterEditor({ items, design, draft, setDraft, w, onOpenProducts }: {
  items: any[]; design: any; draft: ShopFilterSettings; setDraft: (next: ShopFilterSettings) => void; w: (text: string) => string; onOpenProducts?: () => void;
}) {
  const { order, shown, colours } = draft;
  const rows = useMemo(() => filterRowsIn(items, { order, shown, colours, names: {} }), [items, order, shown, colours]);
  const shades = useMemo(() => shadesIn(items, { ...NO_FILTER_SETTINGS, colours }), [items, colours]);
  const guesses = useMemo(() => new Map(shadesIn(items).map((s) => [shadeKey(s.shade), s.value])), [items]);
  const [allShades, setAllShades] = useState(false);
  const { rowName, valueLabel } = filterLabels(design, rows.flatMap((r) => (r.group ? [r.group] : [])));
  const groupName = (group: (typeof COLOUR_GROUPS)[number]) => valueLabel("colour", { key: group, label: "", group });

  if (!rows.length) return (
    <SectionCard>
      <EmptyState sketch="cards" title="Your filters appear by themselves"
        description={w("Once your books have different prices, sizes, colours or details, the ways to filter them show here and on your website.")}
        action={onOpenProducts && <SecondaryButton onClick={onOpenProducts}>{w("Go to your books")}</SecondaryButton>} />
    </SectionCard>
  );

  const move = (from: number, to: number) => {
    const keys = rows.map((r) => r.key);
    const [key] = keys.splice(from, 1);
    keys.splice(to, 0, key);
    // A filter whose products are gone for now keeps its place for when they are back.
    setDraft({ ...draft, order: [...keys, ...order.filter((k) => !keys.includes(k))] });
  };
  const setShade = (shade: string, value: string) => {
    const key = shadeKey(shade);
    const usual = guesses.get(key);
    const same = isColourGroup(usual) ? value === usual : value === OWN_NAME;
    setDraft({ ...draft, colours: same ? without(colours, key) : { ...colours, [key]: value } });
  };
  const about = (row: FilterRow): string => {
    if (row.kind === "price") { const [low, high] = priceBounds(items); return `A slider from ${MONEY_SIGN}${amountText(low)} to ${MONEY_SIGN}${amountText(high)}`; }
    if (row.kind === "format") return "Paperback, hardcover, ebook and more";
    const { values, products } = row.group!;
    if (row.key === "colour") return `${values.length} colours to pick from, in ${productCount(products, w("book")).toLowerCase()}`;
    const names = values.map((v) => v.label);
    return `${names.slice(0, 4).join(", ")}${names.length > 4 ? ` and ${names.length - 4} more` : ""}, in ${productCount(products, w("book")).toLowerCase()}`;
  };
  // Shades that fit no colour come first: they are the ones that need the owner.
  const sorted = [...shades.filter((s) => !isColourGroup(guesses.get(shadeKey(s.shade)))), ...shades.filter((s) => isColourGroup(guesses.get(shadeKey(s.shade))))];
  const listed = allShades ? sorted : sorted.slice(0, SHADES_FIRST);

  return (
    <div className="fl-grid" data-one={shades.length ? undefined : ""}>
      <SectionCard title="Your filters" description={w("Found in your books. Shoppers see them in this order, after search, In stock and On sale.")} flush collapsible={false}>
        <ul className="fl-rows">
          {rows.map((row, i) => {
            const usual = rowName(row.key, row.name);
            const name = draft.names[row.key] ?? usual;
            return (
              <li key={row.key} className="fl-row" data-off={row.shown ? undefined : ""}>
                <span className="fl-move">
                  <button type="button" className="fl-icon" disabled={i === 0} aria-label={`Move ${usual} up`} onClick={() => move(i, i - 1)}><ArrowUp size={16} aria-hidden /></button>
                  <button type="button" className="fl-icon" disabled={i === rows.length - 1} aria-label={`Move ${usual} down`} onClick={() => move(i, i + 1)}><ArrowDown size={16} aria-hidden /></button>
                </span>
                <span className="fl-words">
                  <input className="rp-input fl-name" value={name} maxLength={FILTER_NAME_MAX} placeholder={usual} aria-label={`Name shoppers see for ${usual}`}
                    onChange={(e) => setDraft({ ...draft, names: { ...draft.names, [row.key]: e.target.value } })} />
                  <span className="fl-about">{about(row)}</span>
                </span>
                <button type="button" role="switch" aria-checked={row.shown} aria-label={`Show ${usual}`} className="rp-toggle-track fl-switch"
                  onClick={() => setDraft({ ...draft, shown: { ...shown, [row.key]: !row.shown } })} />
              </li>
            );
          })}
        </ul>
      </SectionCard>
      {shades.length > 0 && (
        <SectionCard title="Colour groups" description={w("Shoppers pick from a few colours. Each shade keeps its own name on the book.")} flush collapsible={false}>
          <ul className="fl-shades">
            {listed.map(({ shade, dot, value }) => {
              const group = isColourGroup(value) ? value : null;
              return (
                <li key={shade} className="fl-shade">
                  {/* A shade with no colour we know shows a question mark, never a white dot. */}
                  <span className="fl-dot" aria-hidden="true" data-unknown={dot || group ? undefined : ""} style={{ background: group === "multi" ? groupDot(group) : dot || (group ? groupDot(group) : undefined) }}>{dot || group ? null : "?"}</span>
                  <span className="fl-shade-name">{shade}</span>
                  <select className="rp-select" aria-label={`Colour for ${shade}`} value={group ?? OWN_NAME} onChange={(e) => setShade(shade, e.target.value)}>
                    {COLOUR_GROUPS.map((g) => <option key={g} value={g}>{groupName(g)}</option>)}
                    <option value={OWN_NAME}>Its own name</option>
                  </select>
                </li>
              );
            })}
          </ul>
          {sorted.length > listed.length && <div className="fl-more"><SecondaryButton onClick={() => setAllShades(true)}>Show all {sorted.length} shades</SecondaryButton></div>}
        </SectionCard>
      )}
    </div>
  );
}
