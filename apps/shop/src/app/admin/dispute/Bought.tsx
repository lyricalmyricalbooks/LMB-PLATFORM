// What the customer bought, in place of the packing steps while their bank holds the money and nothing is left to pack.
import "./bank.css";
import { Photo } from "../riso/board";
import { firstName, photoOf, sum } from "../orderChange/changeView";

export function Bought({ order, books }: { order: any; books: Record<string, any> }) {
  return (
    <section className="bk-bought">
      <h2>What {firstName(order)} bought</h2>
      <ul>{(order.items || []).map((i: any, n: number) => (
        <li key={n}><Photo src={i.photoUrl || photoOf(books[i.id])} name={i.title} /><div><strong>{i.title}</strong><em>{[i.variantName, i.quantity > 1 ? `${i.quantity} of these` : ""].filter(Boolean).join(", ")}</em></div><b>{sum(Math.round((Number(i.price) || 0) * 100) * (Number(i.quantity) || 1))}</b></li>
      ))}</ul>
    </section>
  );
}
