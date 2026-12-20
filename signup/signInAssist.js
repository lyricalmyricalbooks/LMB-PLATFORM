const DRAFT_KEY = "colophon_onboarding_draft";

/**
 * Strips spaces and dashes from 6-digit email sign-in codes.
 */
export function normalizeCodeInput(raw) {
  const digits = String(raw ?? "").replace(/[\s-]+/g, "");
  return {
    digits,
    valid: /^\d{6}$/.test(digits),
  };
}

/**
 * Detects blocked popups or in-app social browsers where Google popup sign-in is unreliable
 * and steers the person to the 6-digit email code cleanly.
 */
export function shouldFallbackFromPopup(errorCode = "", userAgent = "") {
  const code = String(errorCode || "");
  if (code === "auth/popup-blocked" || code === "auth/operation-not-supported-in-this-environment") {
    return {
      fallback: true,
      message: "Your browser blocked the Google window. Enter your email to get a 6-digit code instead.",
    };
  }
  if (/Instagram|FBAN|FBAV|LinkedInApp|TikTok/i.test(String(userAgent || ""))) {
    return {
      fallback: true,
      message: "In-app browsers often block Google popups. Enter your email to get a 6-digit code instead.",
    };
  }
  return { fallback: false, message: "" };
}

export function saveOnboardingDraft(storage, draft) {
  try {
    storage?.setItem(DRAFT_KEY, JSON.stringify({ ...draft, savedAt: Date.now() }));
    return true;
  } catch {
    return false;
  }
}

export function loadOnboardingDraft(storage, pressId) {
  try {
    const raw = storage?.getItem(DRAFT_KEY);
    const draft = raw ? JSON.parse(raw) : null;
    if (pressId !== undefined && (!pressId || draft?.pressId !== pressId)) return null;
    if (!Number.isFinite(draft?.savedAt) || Date.now() - draft.savedAt > 86400000) return null;
    return draft;
  } catch {
    return null;
  }
}

export function clearOnboardingDraft(storage) {
  try {
    storage?.removeItem(DRAFT_KEY);
    return true;
  } catch {
    return false;
  }
}

/**
 * Retries single-sign-in handoff once before falling back to the plain admin address.
 */
export async function resolveStoreEntry({ shopId, openUrl, switchFn, maxAttempts = 2 }) {
  if (shopId && typeof switchFn === "function") {
    for (let i = 0; i < maxAttempts; i += 1) {
      try {
        const res = await switchFn(shopId);
        if (res?.url) return { url: res.url, signedIn: true };
      } catch {
        // retry once
      }
    }
  }
  return { url: openUrl || "../account/", signedIn: false };
}

// Only compare editable answers. Never copy consent, account identifiers or server state.
export function draftDifferences(local, record) {
  if (!local || local.pressId !== record.pressId || (local.draftVersion ?? 0) === (record.draftVersion ?? 0)) return [];
  return ["pressName", "country", "language", "timeZone", "shopType", "catalogue", "does", "look", "lookStyle"]
    .filter(key => !(record.design && key.startsWith("look")) && Object.hasOwn(local, key))
    .map(key => ({ key, device: local[key] ?? "", saved: record.setupDraft?.[key] ?? record[key] ?? "" }))
    .filter(row => row.device !== row.saved);
}

// Serialize writes so a slow response cannot replace a newer edit in this tab.
// The server compares versions again in its transaction, including on final submission.
export function syncSetupDraft({ pressId, version = 0, storage, send, notify, delay = 600 }) {
  let timer, pending, saving, stopped = false, conflict = false;
  function persist() {
    return saveOnboardingDraft(storage, { ...pending, pressId, draftVersion: version });
  }
  async function flush() {
    clearTimeout(timer);
    if (stopped || conflict || !pending) return;
    if (saving) return saving;
    const snapshot = pending;
    saving = Promise.resolve().then(() => send({ ...snapshot, pressId, draftVersion: version })).then(answer => {
      if (stopped) return;
      if (answer.draftVersion !== version + 1) throw new Error("Missing draft confirmation");
      version = answer.draftVersion;
      if (snapshot === pending) {
        pending = null;
        clearOnboardingDraft(storage);
        notify("saved");
      } else persist();
    }).catch(error => {
      if (stopped) return;
      conflict = error.status === 409;
      notify(conflict ? "conflict" : "offline");
    }).finally(() => {
      saving = null;
      if (!stopped && snapshot !== pending && pending && !conflict) timer = setTimeout(flush, delay);
    });
    return saving;
  }
  return {
    edit(fields) {
      if (stopped) return;
      pending = fields;
      persist();
      if (conflict) return;
      notify("saving");
      clearTimeout(timer);
      timer = setTimeout(flush, delay);
    },
    flush,
    async prepare() {
      clearTimeout(timer);
      await saving;
      clearTimeout(timer);
      if (stopped || conflict) throw new Error("Setup has changed. Reload the latest answers before continuing.");
      return version;
    },
    stop() { stopped = true; clearTimeout(timer); },
  };
}
