// Goes through a starter website in the designer the way its owner does (27 December 2026): on every page, each part is
// clicked, its words are typed over, one part is moved, copied, hidden and taken away and Undo brings it back, everything
// saves and is still there after coming back, and Publish sends what was on the page. The page being edited has to look as
// shoppers will see it: every part, photo and line in the same place and size. Used by studio-e2e.mjs for each starter.
//
// It returns what went wrong, all of it, so one run tells the whole story of a starter.

const until = async (page, read, want, tries = 40) => { for (let i = 0; i < tries; i++) { if (want(await read())) return true; await page.waitForTimeout(150); } return false; };
const frameOf = page => page.frames().find(f => f !== page.mainFrame() && /preview=true/.test(f.url()));
const ready = async page => {
  await page.locator(".studio-preview-status", { hasText: "Preview connected" }).waitFor({ state: "attached", timeout: 40000 });
  await page.frameLocator("iframe").first().locator("[data-fm-section]:visible").first().waitFor({ timeout: 20000 })
    .catch(async () => { throw new Error(`the page stayed empty at ${page.url().split("#")[1]}: ${await frameOf(page)?.evaluate(() => `${location.pathname} "${document.body.innerText.slice(0, 160).replace(/\s+/g, " ")}" ${[...document.querySelectorAll("[data-fm-section]")].map(e => Math.round(e.getBoundingClientRect().height)).join(",")}`).catch(() => "no preview")}; the draft's parts per page: ${await page.evaluate(() => Object.entries(window.__studioFixture.settings.draftDesign).filter(([, v]) => Array.isArray(v?.sections)).map(([k, v]) => `${k} ${v.sections.length}`).join(", "))}`); });
  await page.waitForTimeout(800);
};
/** Lets every photo further down load, so nothing moves while two readings are compared. */
const settle = async page => {
  const f = frameOf(page);
  await f.evaluate(async () => {
    for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight) { scrollTo(0, y); await new Promise(r => setTimeout(r, 60)); }
    scrollTo(0, 0);
    await Promise.all([...document.images].filter(i => !i.complete).map(i => new Promise(r => { i.onload = i.onerror = r; setTimeout(r, 3000); })));
  });
  await page.waitForTimeout(300);
};
/** What the page did while Playwright waited to click. */
const why = error => { const all = String(error.message).split("\n").map(l => l.trim()); return [all[0], all.find(l => /intercepts|not visible|not stable|disabled/.test(l))].filter(Boolean).join(", ").slice(0, 220); };
/** The page keeps its size when the designer's own bars come and go, so heights set by the screen can be compared. */
const sameSize = async (page, want) => {
  for (let i = 0; i < 3; i++) {
    const now = await frameOf(page).evaluate(() => [innerWidth, innerHeight]), view = page.viewportSize();
    if (now[0] === want[0] && now[1] === want[1]) return;
    await page.setViewportSize({ width: view.width + want[0] - now[0], height: view.height + want[1] - now[1] });
    await page.waitForTimeout(400);
  }
};
/** Where every part, photo and piece of words sits, from the top of the page. A page's own title (h1) may stand alone, over a photo; a heading (h2) with nothing under it is a fault. */
const places = page => frameOf(page).evaluate(() => {
  const out = {};
  for (const part of document.querySelectorAll("[data-fm-section]")) {
    const heading = part.querySelector("h1,h2,h3,p"), name = `part ${Object.keys(out).length + 1} (${(heading?.textContent || "no words").trim().slice(0, 24)})`, box = el => { const b = el.getBoundingClientRect(); return [b.left, b.top - part.getBoundingClientRect().top, b.width, b.height].map(Math.round); };
    const b = part.getBoundingClientRect();
    out[`${part.dataset.fmSection}`] = { name, size: [Math.round(b.width), Math.round(b.height)],
      bare: b.height > 8 && !part.querySelector("h1") && !!part.querySelector("h2") && !part.querySelector("img,video,iframe,input,svg,a,button") && part.innerText.trim() === part.querySelector("h2").innerText.trim(),
      inside: [...part.querySelectorAll("img,[data-theme-field],video")].filter(el => el.getClientRects().length && !el.closest("[data-photo-slot],.animate-marquee")).map(el => ({ what: el.dataset.themeField || el.tagName.toLowerCase(), at: box(el) })) };
  }
  return { parts: out, screen: [innerWidth, innerHeight], sideways: document.documentElement.scrollWidth > innerWidth + 1, words: document.body.innerText };
});
const STRAY = /\bundefined\b|\bNaN\b|\[object Object\]|\{\{/;
const near = (a, b) => a.every((v, i) => Math.abs(v - b[i]) <= 2);
const saves = page => page.evaluate(() => window.__studioFixture.calls.filter(c => c.method === "saveDesign").map(c => c.args[0].design));

/** Clicks a part itself, near its left edge, where nothing lies over it (a header can stay at the top of the screen). */
const clickPart = async (page, id) => {
  const f = frameOf(page), at = await f.evaluate(async key => {
    const el = document.querySelector(`[data-fm-section="${key}"]`);
    // The part picked just before may still be scrolling into view, so this waits until the page rests on this one.
    for (let i = 0, was = NaN; i < 12; i++) {
      const now = el.getBoundingClientRect();
      if (now.top === was && now.top < innerHeight * .7 && now.bottom > innerHeight * .2) break;
      el.scrollIntoView({ block: now.height > innerHeight * .7 ? "start" : "center", behavior: "instant" });
      was = el.getBoundingClientRect().top;
      await new Promise(r => setTimeout(r, 200));
    }
    const b = el.getBoundingClientRect(), from = Math.max(b.top, 0), to = Math.min(b.bottom, innerHeight);
    // Bare ground first; a part that is one big photo has none, so the photo is clicked.
    for (const taken of ["[data-theme-field],[data-studio-overlay]", "[data-studio-overlay]"])
      for (const x of [5, 12, 24, b.width / 2]) for (let y = from + 4; y < to - 2; y += 8) { const hit = document.elementFromPoint(b.left + x, y); if (hit && el.contains(hit) && !hit.closest(taken)) return { x, y: y - b.top }; }
    const over = document.elementFromPoint(b.left + b.width / 2, (from + to) / 2);
    return { none: `${over ? `${over.tagName.toLowerCase()}.${String(over.className?.baseVal ?? over.className).slice(0, 40)} ${over.getAttribute("aria-label") || ""} lies over it` : "it is off the screen"} (${Math.round(b.top)} to ${Math.round(b.bottom)} of ${innerHeight})` };
  }, id);
  if (at.none) throw new Error(at.none);
  await page.frameLocator("iframe").first().locator(`[data-fm-section="${id}"]`).first().click({ position: at, timeout: 5000 });
  await page.waitForTimeout(150);
  const frame = page.frameLocator("iframe").first();
  if (await frame.locator("[contenteditable]:focus").count()) await page.keyboard.press("Escape");
  // A photo or card that fills the part takes the click. The way back in the panel picks the part around it.
  for (let i = 0; i < 3; i++) {
    await frame.getByRole("toolbar", { name: /^Selected (section|block) actions$/ }).waitFor({ timeout: 3000 }).catch(() => {});
    if (!await frame.getByRole("toolbar", { name: "Selected block actions" }).count()) break;
    await page.locator("[data-studio-settings-back]").first().click({ timeout: 5000 });
    await page.waitForTimeout(300);
  }
};

/** What sits elsewhere, or has another size, for shoppers than while editing. */
function differences(where, editing, shopper) {
  const found = [];
  for (const [id, part] of Object.entries(editing.parts)) {
    const other = shopper.parts[id], at = `${where} › ${part.name}`;
    if (!other) { found.push(`${at}: shows while editing but not to shoppers`); continue; }
    if (!near(part.size, other.size)) found.push(`${at}: ${part.size.join("×")} while editing, ${other.size.join("×")} for shoppers`);
    if (part.inside.length !== other.inside.length) { found.push(`${at}: ${part.inside.length} pieces while editing, ${other.inside.length} for shoppers`); continue; }
    const moved = part.inside.map((el, i) => ({ ...el, was: other.inside[i] })).filter(el => el.was.what !== el.what || !near(el.at, el.was.at));
    if (moved.length) found.push(`${at}: ${moved.slice(0, 3).map(m => `${m.what} at ${m.at.join(",")}, for shoppers ${m.was.at.join(",")}`).join("; ")}`);
  }
  return found;
}

/** `edit: false` only looks at what shoppers get: the designer fills an empty shop's rows with the starter's samples, and Publish says so. `quick`: one line of words in each part (phones). */
export async function walkStarter(page, { base, query, edit = true, quick = false }) {
  // The home page, then every page this starter sets out itself.
  const pages = await page.evaluate(() => ["", ...Object.entries(window.__studioFixture.settings.draftDesign).filter(([key, page]) => key.startsWith("page:") && page?.sections?.length).map(([key]) => key)]);
  if (!edit || quick) pages.length = 1;
  const faults = [], fault = words => faults.push(words), mod = process.platform === "darwin" ? "Meta" : "Control";
  const undo = () => page.getByRole("button", { name: /^Undo/ }).first().click();
  const typed = [];
  const view = page.viewportSize();
  let mark = 0, kept = null;
  await page.emulateMedia({ reducedMotion: "reduce" });
  page.on("dialog", dialog => dialog.accept().catch(() => {})); // "Leave without saving?" between pages.
  for (const at of pages) {
    const where = at || "home";
    if (kept) await page.evaluate(d => sessionStorage.setItem("fixtureDesign", d), JSON.stringify(kept));
    await page.goto(`${base}/studio-fixture.html${query}#designer${at ? `?t=${at}` : ""}`);
    await page.reload();
    await ready(page);
    await settle(page);
    const editing = await places(page);
    if (editing.sideways) fault(`${where}: the page scrolls sideways`);
    const stray = editing.words.match(STRAY);
    if (stray) fault(`${where}: the page says "${stray[0]}"`);

    // As a shopper: the same page, in the same places.
    if (!quick) {
      await page.getByRole("button", { name: "See it as a shopper" }).click();
      await page.getByRole("button", { name: "Back to editing" }).waitFor({ timeout: 8000 });
      await sameSize(page, editing.screen);
      await settle(page);
      const shopper = await places(page);
      const odd = shopper.words.match(STRAY);
      if (odd) fault(`${where}: shoppers read "${odd[0]}"`);
      if (shopper.sideways) fault(`${where}: the page scrolls sideways for shoppers`);
      for (const part of Object.values(shopper.parts)) if (part.bare) fault(`${where} › ${part.name}: shoppers get a heading with nothing under it`);
      if (!edit) continue;
      // Read again before calling it a fault: a slow machine can still be laying the page out.
      let found = differences(where, editing, shopper);
      if (found.length) { await sameSize(page, editing.screen); await page.waitForTimeout(1000); found = differences(where, editing, await places(page)); }
      faults.push(...found);
      for (const [id, part] of Object.entries(shopper.parts)) if (!editing.parts[id]) fault(`${where} › ${part.name}: shoppers see it, the designer doesn't`);
      await page.getByRole("button", { name: "Back to editing" }).click();
      await page.getByRole("button", { name: "See it as a shopper" }).waitFor({ timeout: 8000 });
      await page.setViewportSize(view);
      await page.waitForTimeout(300);
    }

    const f = page.frameLocator("iframe").first();
    for (const [id, part] of Object.entries(editing.parts)) {
      const box = f.locator(`[data-fm-section="${id}"]`).first();
      // Every line of words: click it and type.
      const fields = box.locator("[data-theme-field]:visible"), count = Math.min(await fields.count(), quick ? 1 : 10);
      for (let i = 0; i < count; i++) {
        const field = fields.nth(i), key = await field.getAttribute("data-theme-field").catch(() => null);
        if (!key) continue;
        const word = `Zq${++mark}x`, name = `${where} › ${part.name} › ${key}`;
        try {
          await page.keyboard.press("Escape");
          await field.scrollIntoViewIfNeeded({ timeout: 3000 });
          // Where a person would click: a spot of the words nothing lies over (a giant word stands behind its products).
          // The photos around it are loaded first, and it is looked for again if the page still moved under the click.
          const spot = () => field.evaluate(async el => {
            const wait = ms => new Promise(r => setTimeout(r, ms));
            await Promise.race([Promise.all([...(el.closest("[data-fm-section]")?.querySelectorAll("img") || [])].map(i => { i.loading = "eager"; return i.decode().catch(() => {}); })), wait(4000)]);
            let b = el.getBoundingClientRect();
            for (let i = 0; i < 20; i++) { await wait(100); const now = el.getBoundingClientRect(), still = now.top === b.top && now.width === b.width; b = now; if (still) break; }
            const at = [0.5, 0.25, 0.75, 0.08, 0.92];
            for (const y of at) for (const x of at) { const hit = document.elementFromPoint(b.left + b.width * x, b.top + b.height * y); if (hit && el.contains(hit)) return { x: b.width * x, y: b.height * y }; }
            return null;
          });
          for (let go = 1; ; go++) {
            const position = await spot();
            try { await field.click({ timeout: 4000, ...(position ? { position } : {}) }); break; } catch (error) { if (go === 3) throw error; }
          }
          await f.locator("[contenteditable]:focus").waitFor({ timeout: 3000 });
        } catch (error) {
          const over = await field.evaluate(el => { const b = el.getBoundingClientRect(), hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return el.contains(hit) || hit?.contains(el) ? "" : `, ${hit?.tagName.toLowerCase()}.${String(hit?.className?.baseVal ?? hit?.className).split(" ")[0]} lies over it`; }).catch(() => "");
          fault(`${name}: a click doesn't start typing${over} (${why(error)})`);
          await page.keyboard.press("Escape");
          continue;
        }
        await page.keyboard.press(`${mod}+End`);
        await page.keyboard.type(` ${word}`);
        await page.keyboard.press(`${mod}+Enter`);
        await page.waitForTimeout(60);
        if (await f.locator("[contenteditable]:focus").count()) await f.getByRole("toolbar", { name: "Edit preview text" }).getByRole("button", { name: "Done" }).click({ timeout: 3000 }).catch(() => fault(`${name}: typing can't be finished`));
        if (!await until(page, () => box.evaluate((el, w) => el.textContent.toLowerCase().includes(w.toLowerCase()), word).catch(() => false), Boolean, 20)) fault(`${name}: the typed words didn't stay on the page`);
        else typed.push({ word, name, at });
      }
      await page.keyboard.press("Escape");
      if (quick) continue;
      // The part itself opens its settings.
      if (part.size[1] < 12) { fault(`${where} › ${part.name}: too small to click`); continue; }
      const missed = await clickPart(page, id).then(() => "", why);
      if (missed) { fault(`${where} › ${part.name}: a click doesn't pick it (${missed})`); continue; }
      const open = page.locator(".studio-inspector, .studio-photo-panel, [data-studio-piece]").first();
      if (!await open.waitFor({ timeout: 4000 }).then(() => true, () => false)) fault(`${where} › ${part.name}: a click doesn't open its settings`);
    }

    // Move, copy, hide and take away one part, each put back with Undo.
    if (!quick) {
      const order = () => frameOf(page).evaluate(() => [...document.querySelectorAll("[data-fm-section]")].map(el => el.dataset.fmSection).join(" "));
      const ids = Object.keys(editing.parts), pick = ids.length > 1 ? ids[1] : ids[0], name = editing.parts[pick]?.name;
      const count = now => now.split(" ").filter(Boolean).length; // A page left with no parts at all counts as none.
      const first = await order();
      const step = async (what, act, changed) => {
        const missed = await clickPart(page, pick).then(() => "", why);
        if (missed) { fault(`${where} › ${name}: a click doesn't pick it (${missed})`); return; }
        const bar = f.locator("[role=toolbar]");
        try { await act(bar); } catch (error) { fault(`${where} › ${name}: can't ${what} (${why(error)}; the bar has ${await bar.evaluateAll(all => all.map(b => b.innerText || [...b.querySelectorAll("button")].map(x => x.getAttribute("aria-label")).join("/")).join(" + ")).catch(() => "?")})`); return; }
        if (!await until(page, order, changed)) { fault(`${where} › ${name}: ${what} changed nothing`); return; }
        await undo();
        if (!await until(page, order, now => now === first)) fault(`${where} › ${name}: Undo after ${what} didn't put the page back`);
      };
      if (ids.length > 1) await step("move up", bar => bar.getByRole("button", { name: "Move up" }).click({ timeout: 5000 }), now => now !== first && count(now) === ids.length);
      await step("duplicate", bar => bar.getByRole("button", { name: "Duplicate" }).click({ timeout: 5000 }), now => count(now) === ids.length + 1);
      // The part is gone and the others stay. A home page left with no parts shows the shop page, so its part may appear.
      await step("delete", bar => bar.getByRole("button", { name: "Delete", exact: true }).click({ timeout: 5000 }), now => { const left = now.split(" "); return !left.includes(pick) && ids.every(id => id === pick || left.includes(id)); });
    }

    // It saves by itself, and is all there after coming back.
    const last = typed.filter(t => t.at === at).pop();
    if (!await until(page, async () => (await saves(page)).pop(), d => !last || (d && JSON.stringify(d).includes(last.word)), 60)) fault(`${where}: the last change isn't saved yet (${await page.locator("[data-studio-status]").first().evaluate(el => `${el.dataset.studioStatus}, ${el.textContent}`).catch(() => "no status")}; ${await page.evaluate(() => `${document.activeElement?.tagName} ${window.__studioFixture.calls.slice(-4).map(c => c.method).join(",")}`)})`);
    kept = (await saves(page)).pop() || kept;
    if (!kept) continue; // A page with no words of its own to type: nothing changed, so nothing to save.
    const text = JSON.stringify(kept);
    for (const t of typed.filter(t => t.at === at)) if (!text.includes(t.word)) fault(`${t.name}: the typed words weren't saved`);
    await page.evaluate(d => sessionStorage.setItem("fixtureDesign", d), text);
    await page.reload();
    await ready(page);
    const back = await frameOf(page).evaluate(() => document.body.textContent.toLowerCase());
    for (const t of typed.filter(t => t.at === at && text.includes(t.word))) if (!back.includes(t.word.toLowerCase())) fault(`${t.name}: the typed words were gone after coming back`);

    // The page's own text is written under Pages: a click on it leads there, and what is typed shows on the page.
    const words = f.locator("[data-page-body]:visible").first();
    if (!quick && await words.count()) {
      const word = `Zq${++mark}x`;
      try {
        await words.click({ timeout: 4000 });
        await page.locator(".studio-inspector [data-write-page]").click({ timeout: 5000 });
        await page.locator(".studio-page-body .ql-editor").click({ timeout: 8000 });
        await page.keyboard.type(`${word} `);
        await f.getByText(word).first().waitFor({ timeout: 8000 });
      } catch (error) { fault(`${where}: the page's text can't be written from the page (${why(error)})`); }
    }
  }

  // Publish sends exactly what the page showed.
  if (edit && !quick) {
    await page.getByRole("button", { name: "Publish", exact: true }).click();
    await page.getByRole("button", { name: "Publish now" }).click({ timeout: 60000 });
    const sent = () => page.evaluate(() => window.__studioFixture.calls.filter(c => c.method === "saveDesign" && c.args[1]?.publish).map(c => c.args[0].design));
    if (!await until(page, async () => (await sent()).length, n => n > 0, 80)) fault("Publish sent nothing");
    else { const live = JSON.stringify((await sent()).pop()); for (const t of typed) if (!live.includes(t.word)) fault(`${t.name}: the typed words weren't published`); }
  }
  return { faults, typed: typed.length };
}
