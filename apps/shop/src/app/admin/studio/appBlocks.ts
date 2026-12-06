export const ALLOWED_APP_SLOTS = ["header", "pdp", "cart", "footer", "section"] as const;
export type AppBlockSlot = (typeof ALLOWED_APP_SLOTS)[number];

export type AppBlockDefinition = {
  id: string;
  title: string;
  slot: AppBlockSlot;
  settings?: Record<string, string | number | boolean>;
};

const DANGEROUS_PATTERN = /(<\s*script\b|javascript:|onerror\s*=|onload\s*=)/i;

function hasDangerousString(value: unknown): boolean {
  if (typeof value === "string") return DANGEROUS_PATTERN.test(value);
  if (Array.isArray(value)) return value.some(hasDangerousString);
  if (value && typeof value === "object") return Object.values(value).some(hasDangerousString);
  return false;
}

export function validateAppBlock(block: AppBlockDefinition): { ok: boolean; error?: string } {
  if (!block || !/^[a-z0-9_-]{2,64}$/i.test(String(block.id || ""))) {
    return { ok: false, error: "App block id must be 2–64 alphanumeric/dash/underscore characters." };
  }
  if (!String(block.title || "").trim()) {
    return { ok: false, error: "App block title is required." };
  }
  if (!(ALLOWED_APP_SLOTS as readonly string[]).includes(block.slot)) {
    return { ok: false, error: "Unsupported app block slot." };
  }
  if (hasDangerousString(block)) {
    return { ok: false, error: "App block contains disallowed script content." };
  }
  return { ok: true };
}
