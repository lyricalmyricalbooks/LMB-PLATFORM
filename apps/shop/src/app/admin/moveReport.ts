// "What comes across": the numbers the Move your shop page shows before anything is brought over. Reading only.
import { planShopMove } from "./shopMove";

export interface ProductReport { products: number; noPhoto: number; problems: string[] }

export function reportProducts(csv: string): ProductReport {
  const { plan } = planShopMove(csv, []);
  const made = plan.rows.filter((r) => r.action === "create");
  return { products: made.length, noPhoto: made.filter((r) => !r.patch?.photos?.length).length, problems: plan.problems };
}
