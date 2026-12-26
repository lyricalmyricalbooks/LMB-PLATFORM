// Real-DOM end-to-end tests for Stockroom Intelligence zero-AI quick asks,
// offline / no-AI-provider availability, "Ask AI instead" escalation,
// persistence across re-render, XSS escaping, and author-role gating.
// Runs 100% offline with local stubs — zero AI tokens, zero cloud calls.

import { describe, it, expect, beforeAll, beforeEach, vi } from 'vitest';
import { loadApp, makeBook } from './helpers/load-app.js';

// Mirrors plain-words/banned.json so user-facing notices are verified free of jargon.
const BANNED_PLAIN_WORDS = /\b(firebase|google[\s-]+cloud|apis?|keys?|web[\s-]?hooks?|secrets?|dns|cnames?|txt|resend|deploy)\b/i;

const HARBOUR = 'harbour';
const FABLE = 'fable';

const initialBooks = [
  makeBook({
    id: HARBOUR,
    title: 'Harbour Lights',
    currency: 'CA$',
    listPrice: 30,
    maxPrint: 100,
    productionCost: 500,
    threshold: 10,
  }),
  makeBook({
    id: FABLE,
    title: 'Small Fables',
    currency: '€',
    listPrice: 20,
    maxPrint: 40,
    productionCost: 400,
    threshold: 12,
  }),
];

let app;
let win;

beforeAll(async () => {
  app = await loadApp({ books: initialBooks });
  win = app.window;
}, 30000);

beforeEach(async () => {
  // Reset AI credentials, disclosure, thread, online state, and fetch stub.
  app.main.TAX_CENTER.settings = { baseCurrency: 'CAD' };
  app.main.TAX_CENTER.businessExpenses = [
    { id: 'b1', desc: 'Postage run', cat: 'shipping', amount: 45, currency: 'CAD', baseAmount: 45, date: '2026-06-10' },
  ];
  localStorage.removeItem('lm_intel_thread');
  localStorage.removeItem('lm_intel_disclosure_v1');
  localStorage.removeItem('lm_intel_provider');
  app.setOnline(true);

  await app.resetBook(HARBOUR, {
    stock: 75,
    sold: 15,
    revenue: 450,
    chStats: { Website: { txns: 2, units: 10, revenue: 300 } },
    hist: [
      { num: 'W-1', chan: 'Website', qty: 10, price: 30, date: '2026-06-12', cur: 'CAD' },
    ],
    ledger: [
      { id: 1, type: 'Shipment', qty: 15, date: '2026-05-01', storeName: 'Corner Books' },
      { id: 2, type: 'Sale', qty: 5, amountDue: 90, date: '2026-06-14', storeName: 'Corner Books', cur: 'CAD', paid: 'pending' },
    ],
    expenses: [],
    stores: [],
  });

  await app.resetBook(FABLE, {
    stock: 30,
    sold: 5,
    revenue: 100,
    chStats: { Fair: { txns: 1, units: 5, revenue: 100 } },
    hist: [
      { num: 'F-1', chan: 'Fair', qty: 5, price: 20, date: '2026-06-15', cur: 'EUR' },
    ],
    ledger: [],
    expenses: [],
    stores: [],
  });

  // Clear in-memory conversation state cleanly via the confirm-backed clear button.
  const clearBtn = document.getElementById('intel-clear');
  if (clearBtn && !clearBtn.hidden) {
    const clearing = win.clearIntelThread();
    await app.answerConfirm(true);
    await clearing;
  }

  vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('network disabled in tests'))));
  win.switchTab('intel');
});

describe('Stockroom Intelligence zero-AI quick asks in the real DOM', () => {
  it('keeps composer enabled offline with no AI provider and answers quick asks locally with 0 fetch calls', async () => {
    app.setOnline(false);
    win.renderIntel();

    const input = document.getElementById('intel-input');
    const send = document.getElementById('intel-send');
    const notice = document.getElementById('intel-notice');

    expect(input.disabled).toBe(false);
    expect(send.disabled).toBe(false);
    expect(notice.hidden).toBe(false);
    expect(notice.textContent).not.toMatch(BANNED_PLAIN_WORDS);

    // Works even before AI privacy disclosure is accepted (0 bytes leave device).
    input.value = 'What is my inventory?';
    await win.sendIntelMessage();

    const thread = document.getElementById('intel-thread');
    expect(thread.querySelector('.intel-quick')).not.toBeNull();
    expect(thread.textContent).toContain('Harbour Lights');
    expect(thread.textContent).toContain('75 on hand');
    expect(thread.textContent).toContain('Small Fables');
    expect(thread.textContent).toContain('35 on hand'); // 40 printed - 5 direct sold
    expect(thread.textContent).toContain('instant from your local records');

    const askAiBtn = thread.querySelector('[data-action="intel.askAi"]');
    expect(askAiBtn).not.toBeNull();
    expect(askAiBtn.textContent.trim()).toBe('Ask AI instead');
    expect(askAiBtn.dataset.question).toBe('What is my inventory?');

    // Persisted in localStorage and survives re-render.
    const saved = JSON.parse(localStorage.getItem('lm_intel_thread'));
    expect(saved.messages.some(m => m.instant === true && m.quick?.kind === 'inventory')).toBe(true);
    expect(saved.history).toEqual([]);

    win.renderIntel();
    expect(document.querySelector('#intel-thread .intel-quick')).not.toBeNull();
    expect(document.querySelector('#intel-thread [data-action="intel.askAi"]')).not.toBeNull();

    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it('shows a plain-word notice (0 banned words, 0 fetch calls) for non-quick asks when no AI provider is set', async () => {
    const input = document.getElementById('intel-input');
    input.value = 'Why did sales dip last month?';
    await win.sendIntelMessage();

    const thread = document.getElementById('intel-thread');
    const status = document.getElementById('intel-status');

    expect(thread.querySelector('.intel-quick')).toBeNull();
    expect(thread.textContent).toMatch(/Tax Centre settings/i);
    expect(thread.textContent).not.toMatch(BANNED_PLAIN_WORDS);
    expect(status.textContent).not.toMatch(BANNED_PLAIN_WORDS);
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it('handles "Ask AI instead" cleanly without a provider or while offline with 0 fetch calls', async () => {
    const input = document.getElementById('intel-input');
    input.value = 'Who owes me money?';
    await win.sendIntelMessage();

    const thread = document.getElementById('intel-thread');
    expect(thread.textContent).toContain('Corner Books');
    expect(thread.textContent).toContain('CA$90.00');

    // (a) Click "Ask AI instead" with no AI provider configured (online).
    const askAiBtn = thread.querySelector('[data-action="intel.askAi"]');
    askAiBtn.click();
    await app.settle();

    expect(globalThis.fetch).not.toHaveBeenCalled();
    expect(thread.textContent).toMatch(/AI is not set up yet/i);
    expect(thread.textContent).not.toMatch(BANNED_PLAIN_WORDS);

    // (b) Configure provider but go offline, then click "Ask AI instead".
    app.main.TAX_CENTER.settings.geminiKey = 'local-stub-only';
    app.setOnline(false);
    win.renderIntel();

    const btnOffline = document.querySelector('#intel-thread [data-action="intel.askAi"]');
    btnOffline.click();
    await app.settle();

    expect(globalThis.fetch).not.toHaveBeenCalled();
    expect(document.getElementById('intel-thread').textContent).toMatch(/offline/i);
    expect(document.getElementById('intel-status').textContent).not.toMatch(BANNED_PLAIN_WORDS);
  });

  it('gates "Ask AI instead" on privacy disclosure when online with a provider, then escalates once accepted', async () => {
    app.main.TAX_CENTER.settings.geminiKey = 'local-stub-only';
    app.setOnline(true);

    const mockFetch = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [{
          content: { role: 'model', parts: [{ text: 'AI deeper breakdown from mocked response.' }] },
          finishReason: 'STOP',
        }],
      }),
    }));
    vi.stubGlobal('fetch', mockFetch);

    // First ask runs locally (0 fetch calls, even before disclosure accepted).
    const input = document.getElementById('intel-input');
    input.value = 'What is my inventory?';
    await win.sendIntelMessage();
    expect(mockFetch).not.toHaveBeenCalled();

    // Clicking "Ask AI instead" before disclosure opens the disclosure card with 0 fetch calls.
    document.querySelector('#intel-thread [data-action="intel.askAi"]').click();
    await app.settle();
    expect(mockFetch).not.toHaveBeenCalled();
    expect(document.getElementById('intel-disclosure').hidden).toBe(false);

    // Accept disclosure, then click "Ask AI instead" -> invokes AI path once.
    win.acceptIntelDisclosure();
    document.querySelector('#intel-thread [data-action="intel.askAi"]').click();
    await app.settle();

    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(document.getElementById('intel-thread').textContent).toContain('AI deeper breakdown from mocked response.');
  });

  it('escapes XSS payloads in book titles and preserves quotes safely in data-question without inline handlers', async () => {
    const xssTitle = '<img src=x onerror="window.__xss=1"> Harbour Lights';
    const originalTitle = app.main.BOOKS[HARBOUR].title;
    app.main.BOOKS[HARBOUR].title = xssTitle;
    try {
      const input = document.getElementById('intel-input');
      input.value = 'What\'s my "inventory"?';
      await win.sendIntelMessage();

      const thread = document.getElementById('intel-thread');
      expect(thread.querySelector('img')).toBeNull();
      expect(window.__xss).toBeUndefined();
      expect(thread.textContent).toContain(xssTitle);
      // Verify zero rendered DOM elements carry any inline on*= event handler attribute.
      for (const el of thread.querySelectorAll('*')) {
        for (const attr of el.attributes) {
          expect(attr.name).not.toMatch(/^on/i);
        }
      }

      const askAiBtn = thread.querySelector('[data-action="intel.askAi"]');
      expect(askAiBtn).not.toBeNull();
      expect(askAiBtn.dataset.question).toBe('What\'s my "inventory"?');
    } finally {
      app.main.BOOKS[HARBOUR].title = originalTitle;
    }
  });

  it('keeps Intelligence tab gated when isAuthor() is true', async () => {
    const { PUBLISHER_ONLY_TABS } = await import('../src/lib/help-guide.js');
    expect(PUBLISHER_ONLY_TABS.has('intel')).toBe(true);
    expect(app.main.isAuthor()).toBe(false);

    sessionStorage.setItem('lm-unlocked', `author:${HARBOUR}`);
    try {
      expect(app.main.isAuthor()).toBe(true);
      win.renderIntel();
      expect(document.getElementById('intel-thread').innerHTML).toBe('');
      expect(document.getElementById('intel-rail').innerHTML).toBe('');

      const input = document.getElementById('intel-input');
      input.value = 'What is my inventory?';
      await win.sendIntelMessage();
      expect(document.getElementById('intel-thread').innerHTML).toBe('');
      expect(globalThis.fetch).not.toHaveBeenCalled();
    } finally {
      sessionStorage.removeItem('lm-unlocked');
    }
    expect(app.main.isAuthor()).toBe(false);
  });
});
