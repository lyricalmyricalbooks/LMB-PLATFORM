// The way out of a first screen that can't start until there is something to sell: the shop's own product list.
import { InkButton } from "./riso/components";
import { useShopWords } from "./shopWords";

export function GoToProducts() {
  const w = useShopWords();
  return <InkButton onClick={() => { window.location.hash = "#catalog"; }}>{w("Go to your books")}</InkButton>;
}
