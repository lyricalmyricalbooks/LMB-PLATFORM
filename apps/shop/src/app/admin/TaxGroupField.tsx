// Tax follows the kind (products round two, step 4, 3 December 2026): which tax group a product is in. It follows the
// product's type, else its kind (shared/taxByKind.ts `taxGroupOf`), and the owner can always pick another or the
// standard rate. Only matters when one of the shop's rates is limited to a group (Settings › Sales tax).
import { SelectField } from "./riso/components";
import { TAX_GROUPS, taxGroupOf } from "../../shared/taxByKind";
import type { TaxGroup } from "../../shared/productTypes";

export function TaxGroupField({ form, set }: { form: any; set: (key: string, value: unknown) => void }) {
  const own = typeof form?.taxGroup === "string" && (form.taxGroup === "none" || form.taxGroup in TAX_GROUPS) ? form.taxGroup : "";
  const followed = taxGroupOf({ ...form, taxGroup: undefined });
  const first = followed.group
    ? `${TAX_GROUPS[followed.group]} (from the product ${followed.from === "kind" ? "kind" : "type"})`
    : "Standard rate (follows the product)";
  const hint = own
    ? "Your pick. Choose the first line to follow the product again."
    : followed.group ? `Follows the ${followed.from === "kind" ? "product kind" : "product type"}. A rate in Settings › Sales tax can be set for this group.` : "Taxed at your shop's usual rate.";
  return (
    <div className="be-taxgroup">
      <SelectField label="Tax group" value={own} hint={hint} onChange={(e) => set("taxGroup", e.target.value || null)}>
        <option value="">{first}</option>
        {(Object.keys(TAX_GROUPS) as TaxGroup[]).map((g) => <option key={g} value={g}>{TAX_GROUPS[g]}</option>)}
        <option value="none">Always the standard rate</option>
      </SelectField>
    </div>
  );
}
