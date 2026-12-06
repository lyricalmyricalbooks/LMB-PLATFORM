import { lite } from "../../lib/lite";
import { inEditorPreview } from "./trackingGuard";
import type { ProductQuestion } from "../features/site/reviewInsights";

/** Reads approved Q&As for a product; returns [] gracefully if the collection is empty or unavailable. */
export async function listApprovedQuestions(bookId: string): Promise<ProductQuestion[]> {
  if (!bookId) return [];
  try {
    const { collection, getDocs, limit, orderBy, query, where, liteDb } = await lite();
    const snap = await getDocs(
      query(
        collection(liteDb, "product-questions"),
        where("bookId", "==", bookId),
        where("status", "==", "approved"),
        orderBy("createdAt", "desc"),
        limit(30),
      ),
    );
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ProductQuestion, "id">) }));
  } catch {
    return [];
  }
}

/** Submits a moderated product question from a shopper. */
export async function submitProductQuestion(input: {
  bookId: string;
  authorName: string;
  question: string;
}): Promise<void> {
  if (inEditorPreview()) return;
  const authorName = String(input.authorName || "").trim().slice(0, 80);
  const question = String(input.question || "").trim().slice(0, 600);
  if (!input.bookId || !authorName || question.length < 5) {
    throw new Error("Please enter your name and question.");
  }
  const { addDoc, collection, liteDb } = await lite();
  await addDoc(collection(liteDb, "product-questions"), {
    bookId: input.bookId,
    authorName,
    question,
    status: "pending",
    createdAt: new Date().toISOString(),
  });
}
