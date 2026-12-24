// Settings › Rules: the owner's rules (`ruleBook/main`) and how often each ran this month (`ruleBook/runs`, counted by
// functions/ruleDesk.js), and the reminder a rule leaves on an order.
import { doc, getDoc, runTransaction, setDoc } from "firebase/firestore";
import { cleanOwnerRules, type OwnerRules, type RuleId } from "../../../shared/ownerRules";
import { db, firestore } from "../../../lib/firebase";

export type RuleRuns = { month: string; counts: Partial<Record<RuleId, number>> };

/** One object so the admin fixture (src/adminFixture/main.ts) can swap in samples. */
export const rulesApi = {
  load: async (): Promise<{ rules: OwnerRules; runs: RuleRuns }> => {
    const [rules, runs] = await Promise.all([getDoc(doc(db, "ruleBook", "main")), getDoc(doc(db, "ruleBook", "runs"))]);
    const ran = runs.data() as RuleRuns | undefined;
    return { rules: cleanOwnerRules(rules.data()), runs: { month: ran?.month || "", counts: ran?.counts || {} } };
  },
  save: (rules: OwnerRules): Promise<void> => setDoc(doc(db, "ruleBook", "main"), cleanOwnerRules(rules)),
  /** The reminder is done (or not after all): the order keeps when. */
  remind: (orderId: string, done: boolean): Promise<void> => runTransaction(firestore, async (tx) => {
    const ref = doc(db, "order-operations", orderId);
    const ops = (await tx.get(ref)).data();
    if (ops?.todo?.text) tx.update(ref, { todo: { text: ops.todo.text, ...(done ? { doneAt: new Date().toISOString() } : {}) } });
  }),
};
