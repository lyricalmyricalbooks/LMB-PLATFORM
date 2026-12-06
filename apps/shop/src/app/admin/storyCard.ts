// 9:16 Story availability card PNG generator (Bookings Plan 6): renders this week's open slots
// onto a 1080x1920 Canvas for Instagram / TikTok Stories with zero external dependencies.

export type StorySlot = { day: string; start: string; serviceName: string };

function formatSlotLine(slot: StorySlot, zone?: string): { dayLabel: string; timeLabel: string; serviceName: string } {
  const ms = Date.parse(slot.start);
  const d = new Date(ms);
  const dayLabel = d.toLocaleDateString(undefined, { timeZone: zone || undefined, weekday: "short", month: "short", day: "numeric" });
  const timeLabel = d.toLocaleTimeString(undefined, { timeZone: zone || undefined, hour: "numeric", minute: "2-digit" });
  return { dayLabel, timeLabel, serviceName: slot.serviceName };
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export async function renderStoryCardPng(args: {
  shopName: string;
  slots: StorySlot[];
  zone?: string;
  urlLabel?: string;
}): Promise<Blob> {
  const W = 1080;
  const H = 1920;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is unavailable in this browser.");

  // Editorial warm dark card
  ctx.fillStyle = "#161514";
  ctx.fillRect(0, 0, W, H);

  // Subtle top accent band
  ctx.fillStyle = "#d96b43";
  ctx.fillRect(88, 120, 120, 10);

  // Shop name
  ctx.fillStyle = "#e8e3dc";
  ctx.font = "600 36px system-ui, -apple-system, sans-serif";
  ctx.fillText((args.shopName || "Studio").slice(0, 36).toUpperCase(), 88, 196);

  // Main headline
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 84px Georgia, serif";
  ctx.fillText("Openings", 88, 330);
  ctx.fillText("this week", 88, 424);

  const shown = args.slots.slice(0, 6);
  let y = 530;
  if (!shown.length) {
    ctx.fillStyle = "#a8a29e";
    ctx.font = "400 40px system-ui, -apple-system, sans-serif";
    ctx.fillText("Check our link in bio for open times.", 88, y + 60);
  } else {
    for (const s of shown) {
      const { dayLabel, timeLabel, serviceName } = formatSlotLine(s, args.zone);
      ctx.fillStyle = "#242220";
      roundRect(ctx, 88, y, W - 176, 152, 24);
      ctx.fill();

      ctx.fillStyle = "#ffffff";
      ctx.font = "600 38px system-ui, -apple-system, sans-serif";
      ctx.fillText(`${dayLabel} · ${timeLabel}`, 128, y + 66);

      ctx.fillStyle = "#b8b2aa";
      ctx.font = "400 30px system-ui, -apple-system, sans-serif";
      ctx.fillText(serviceName.slice(0, 34), 128, y + 114);

      y += 178;
    }
  }

  // Footer CTA pill
  ctx.fillStyle = "#ffffff";
  roundRect(ctx, 88, H - 260, W - 176, 120, 60);
  ctx.fill();

  ctx.fillStyle = "#161514";
  ctx.font = "700 38px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("Tap link in bio to reserve", W / 2, H - 186);

  if (args.urlLabel) {
    ctx.fillStyle = "#a8a29e";
    ctx.font = "400 26px system-ui, -apple-system, sans-serif";
    ctx.fillText(args.urlLabel.slice(0, 48), W / 2, H - 90);
  }

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Could not create PNG."))), "image/png");
  });
}
