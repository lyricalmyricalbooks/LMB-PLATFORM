import { PRODUCT_TYPES, typeById, typeStart } from "../../../shared/productTypes";

/** The kinds of product and their details, as the helper is told them. */
export const PRODUCT_TYPES_FOR_AI = () => PRODUCT_TYPES.map((t) => ({ id: t.id, name: t.name, facts: (typeById(t.id)?.facts ?? []).map((f) => ({ key: f.key, label: f.label })) }));
export { typeById, typeStart };
