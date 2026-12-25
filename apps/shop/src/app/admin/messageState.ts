// A message from the shop's website (`contactMessages`), shared by Messages and a customer's own page.
export type ContactMessage = {
  id: string;
  name: string;
  email: string;
  phone?: string;
  subject?: string;
  message: string;
  page?: string;
  /** Sent from a Studio form: its name and each question's answer (blank ones too, in order). */
  form?: string;
  answers?: Array<{ label: string; value: string }>;
  status?: "new" | "emailed" | "read" | "archived" | "replied";
  replies?: Array<{ at: string; body: string; by?: string }>;
  createdAt?: any;
};

export const isUnread = (m: ContactMessage) => m.status === "new" || m.status === "emailed" || !m.status;
export const hasReplied = (m: ContactMessage) => m.status === "replied" || (Array.isArray(m.replies) && m.replies.length > 0);
export const toDate = (v: any): Date | null => (v?.toDate ? v.toDate() : v ? new Date(v) : null);
