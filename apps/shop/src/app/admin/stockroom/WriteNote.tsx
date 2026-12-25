// Write to one stockist or customer from the shop's own address, in the window every page writes with (WritePeople).
import { auth } from "../../../lib/firebase";
import { WritePeople } from "../WritePeople.tsx";
import type { Idea } from "../writePeople";
import { stockistReceiptApi } from "./stockistReceipt";

export function WriteNote({ name, to, about, title, ideas, start, onClose, onSent }: {
  name: string; to: string; about: string; title: string; ideas: Idea[]; start?: Idea; onClose: () => void; onSent?: (message: { subject: string }) => void;
}) {
  return (
    <WritePeople title={title} names={[name]} people={1} about={about} ideas={ideas} start={start} onClose={onClose}
      send={async (m) => {
        const mine = auth.currentUser?.email || "";
        if (m.test && !mine) throw new Error("Sign in again to send yourself a test.");
        await stockistReceiptApi.sendNote({ to: m.test ? mine : to, subject: m.subject, text: m.body });
        if (!m.test) onSent?.({ subject: m.subject });
        return { ok: true, sent: 1, failed: [], left: 0 };
      }} />
  );
}
