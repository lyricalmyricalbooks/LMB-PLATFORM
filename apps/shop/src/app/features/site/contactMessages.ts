import { inEditorPreview } from "../../lib/trackingGuard";

// Contact-form submissions → Firestore `contactMessages` (create-only for the public,
// see firestore.rules). The `onContactMessage` Cloud Function emails each one to the shop.
export type ContactMessageInput = {
  name: string;
  email: string;
  phone?: string;
  subject?: string;
  message: string;
  page?: string;
  /** A form built in Studio (Form section, plan phase 5): its name in the inbox and the answers, in order. */
  form?: string;
  answers?: FormAnswer[];
};

export type FormAnswer = { label: string; value: string };
export const MAX_FORM_ANSWERS = 30;

/** The answers as lines for the message box the inbox and the shop's email already show. */
export function answersText(answers: FormAnswer[]): string {
  return answers.filter(a => a.value).map(a => `${a.label}: ${a.value}`).join("\n");
}

export function buildContactMessage(input: ContactMessageInput) {
  return {
    name: input.name.slice(0, 120),
    // Lower-cased so a privacy export/erase for the address finds this message whatever capitalisation was typed.
    email: input.email.trim().toLowerCase().slice(0, 254),
    phone: (input.phone || "").slice(0, 40),
    subject: (input.subject || "").slice(0, 200),
    message: input.message.slice(0, 5000),
    page: (input.page || "").slice(0, 300),
    status: "new" as const,
    ...(input.form !== undefined || input.answers ? {
      form: String(input.form || "").slice(0, 80),
      answers: (input.answers || []).slice(0, MAX_FORM_ANSWERS).map(a => ({ label: String(a.label || "").slice(0, 120), value: String(a.value || "").slice(0, 2000) })),
    } : {}),
  };
}

export async function submitContactMessage(input: ContactMessageInput) {
  // The Studio and Online store previews run the real storefront: never write a real message from a preview.
  if (inEditorPreview()) return;
  const [{ addDoc, collection, serverTimestamp }, { liteDb }] = await Promise.all([
    import("firebase/firestore/lite"),
    import("../../../lib/firestoreLite"),
  ]);
  await addDoc(collection(liteDb, "contactMessages"), { ...buildContactMessage(input), createdAt: serverTimestamp() });
}
