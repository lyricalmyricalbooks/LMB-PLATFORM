// Multi-channel alert fallback: if Gmail fails or nears its 2,000/day cap, post to a backup webhook.
export const DEFAULT_DAILY_LIMIT = 1800;

export function withAlertFallback(notify, { webhookUrl = "", fetch = globalThis.fetch, sentCountToday = async () => 0, dailyLimit = DEFAULT_DAILY_LIMIT } = {}) {
  const url = String(webhookUrl ?? "").trim();
  if (!url) return notify;

  async function postWebhook(message, reason) {
    const subject = message?.data?.pressName ? `${message.data.pressName}: ${message.data.check ?? message.kind}` : String(message?.kind ?? "platform-alert");
    const payload = {
      text: `[Colophon Alert] ${subject} (${message?.data?.state ?? reason}) — ${message?.data?.detail ?? ""}`.trim(),
      reason,
      kind: message?.kind ?? null,
      shopId: message?.shopId ?? null,
      data: message?.data ?? null,
    };
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) throw new Error(`Alert webhook answered ${res.status}`);
    return { id: "webhook-fallback", via: "webhook" };
  }

  return {
    ...notify,
    async sendPlatform(message) {
      const count = await Promise.resolve().then(() => sentCountToday()).catch(() => 0);
      if (count >= dailyLimit) {
        return postWebhook(message, "daily_email_cap_near");
      }
      try {
        return await notify.sendPlatform(message);
      } catch (err) {
        return postWebhook(message, `email_failed: ${err?.message ?? err}`);
      }
    },
  };
}
