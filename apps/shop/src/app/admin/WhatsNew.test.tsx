// @vitest-environment jsdom
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { beforeEach, expect, it, vi } from 'vitest';
import { WhatsNew } from './WhatsNew';
import { APP_UPDATES } from './appUpdates';
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

// The notes arrive on their own a moment after the page (or at once when the window opens).
const notesIn = () => act(async () => { await import('./appUpdates'); await new Promise((r) => setTimeout(r, 0)); });

let container: HTMLDivElement;
beforeEach(() => { container = document.createElement('div'); document.body.replaceChildren(container); try { localStorage.clear(); } catch {} });

it('leaves the notes out of the first download, then brings them once the page is up', async () => {
  vi.useFakeTimers();
  try {
    const root = createRoot(container);
    await act(async () => root.render(<WhatsNew appearance="light" onNavigate={() => {}} onHistoryOpen={() => {}} />));
    const button = container.querySelector<HTMLButtonElement>('button.rp-news-bell')!;
    expect(button.getAttribute('aria-label')).toBe("What's new");
    expect(container.querySelector('.rp-news-dot')).toBeNull();
    await act(async () => { vi.advanceTimersByTime(1600); });
    vi.useRealTimers();
    await notesIn();
    expect(button.getAttribute('aria-label')).toContain(APP_UPDATES[0].title);
    expect(container.querySelector('.rp-news-dot')).not.toBeNull();
    await act(async () => root.unmount());
  } finally { vi.useRealTimers(); }
});

it('is a bell that opens every note in a pop-up and clears its new-update dot', async () => {
  const onHistoryOpen = vi.fn();
  const root = createRoot(container);
  await act(async () => root.render(<WhatsNew appearance="light" onNavigate={() => {}} onHistoryOpen={onHistoryOpen} />));
  const button = container.querySelector<HTMLButtonElement>('button.rp-news-bell')!;
  expect(button.getAttribute('aria-label')).toContain(APP_UPDATES[0].title);
  expect(container.textContent).not.toContain(APP_UPDATES[0].summary);
  expect(container.querySelector('.rp-news-dot')).not.toBeNull();
  await act(async () => button.click());
  expect(onHistoryOpen).toHaveBeenCalled();
  expect(document.body.querySelector('[role="dialog"]')?.textContent).toContain(APP_UPDATES[0].summary);
  expect(container.querySelector('.rp-news-dot')).toBeNull();
  await act(async () => root.unmount());
});

it('opens from outside too (the phone More page) and reports closing', async () => {
  const onOpenChange = vi.fn();
  const root = createRoot(container);
  await act(async () => root.render(<WhatsNew appearance="light" onNavigate={() => {}} onHistoryOpen={() => {}} open onOpenChange={onOpenChange} />));
  await notesIn();
  expect(document.body.querySelector('[role="dialog"]')?.textContent).toContain(APP_UPDATES[0].summary);
  expect(container.querySelector('.rp-news-dot')).toBeNull();
  await act(async () => root.unmount());
});

const alert = (id: string, tone: string, action: string) => ({ id, tone, title: `Title ${id}`, detail: `Detail ${id}`, orderIds: [], action }) as any;
const press = (root: ParentNode, words: string) => act(async () => Array.from(root.querySelectorAll('button')).find((b) => b.textContent === words)!.click());

it('gives every alert its own button, a way to hide it, and the rest on their page', async () => {
  const onAlert = vi.fn(), onHide = vi.fn(), onOpenAlerts = vi.fn(), onCheck = vi.fn(), onShowHidden = vi.fn();
  const alerts = [alert('d1', 'danger', 'webhook'), alert('r1', 'warning', 'retry'), ...['a', 'b', 'c', 'd'].map((id) => alert(id, 'warning', 'stock'))];
  const root = createRoot(container);
  await act(async () => root.render(<WhatsNew appearance="light" onNavigate={() => {}} onHistoryOpen={() => {}} alerts={alerts} onAlert={onAlert}
    onHide={onHide} hiddenCount={1} onShowHidden={onShowHidden} onOpenAlerts={onOpenAlerts} checkedAt={Date.now()} onCheck={onCheck} />));
  const button = container.querySelector<HTMLButtonElement>('button.rp-news-bell')!;
  expect(container.querySelector('.rp-bell-count')?.textContent).toBe('6');
  expect(container.querySelector('.rp-bell-count')?.hasAttribute('data-urgent')).toBe(true);
  expect(button.getAttribute('aria-label')).toBe("6 alerts, one or more urgent, and what's new");
  await act(async () => button.click());
  const dialog = () => document.body.querySelector('[role="dialog"]')!;
  expect(dialog().querySelectorAll('.bw-alerts > li').length).toBe(5);
  expect(dialog().textContent).toContain('Checked at');
  await press(dialog(), 'Check again');
  expect(onCheck).toHaveBeenCalled();
  await press(dialog(), 'Show it');
  expect(onShowHidden).toHaveBeenCalled();
  await act(async () => dialog().querySelector<HTMLButtonElement>('button[aria-label="More for Title d1"]')!.click());
  await act(async () => Array.from(document.body.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')).find((b) => b.textContent === 'Hide until tomorrow')!.click());
  expect(onHide).toHaveBeenCalledWith(alerts[0]);
  // A check that couldn't finish can't be hidden, and trying again keeps the window open.
  expect(dialog().querySelector('button[aria-label="More for Title r1"]')).toBeNull();
  await press(dialog(), 'Try again');
  expect(dialog()).not.toBeNull();
  await press(dialog(), 'Open payment checks');
  expect(onAlert).toHaveBeenLastCalledWith(alerts[0]);
  expect(dialog()).toBeNull();
  await act(async () => button.click());
  await press(dialog(), 'See all 6 alerts');
  expect(onOpenAlerts).toHaveBeenCalled();
  await act(async () => root.unmount());
});

it('says all is well only after a check, and never while something is hidden', async () => {
  const root = createRoot(container);
  const show = (props: object) => act(async () => root.render(<WhatsNew appearance="light" onNavigate={() => {}} onHistoryOpen={() => {}} open {...props} />));
  const text = () => document.body.querySelector('[role="dialog"]')!.textContent;
  await show({ checking: true });
  expect(text()).not.toContain('needs you');
  await show({ checkedAt: Date.now() });
  expect(text()).toContain('Nothing needs you');
  await show({ checkedAt: Date.now(), hiddenCount: 2 });
  expect(text()).toContain('Nothing else needs you');
  await act(async () => root.unmount());
});

it('marks what is new since the last look, shows a page at a time and searches every note', async () => {
  localStorage.setItem('lm:whats-new-seen', APP_UPDATES[3].id);
  const root = createRoot(container);
  await act(async () => root.render(<WhatsNew appearance="light" onNavigate={() => {}} onHistoryOpen={() => {}} open />));
  await notesIn();
  const dialog = document.body.querySelector('[role="dialog"]')!;
  expect(dialog.querySelectorAll('.bw-new').length).toBe(3);
  expect(dialog.textContent).toContain('3 since you last looked');
  expect(dialog.querySelectorAll('.bw-note').length).toBe(8);
  await press(dialog, 'Show older');
  expect(dialog.querySelectorAll('.bw-note').length).toBe(16);
  const type = (value: string) => act(async () => {
    const input = dialog.querySelector('input')!;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  const oldest = APP_UPDATES[APP_UPDATES.length - 1];
  await type(oldest.title);
  expect(dialog.textContent).toContain(oldest.summary);
  await type('zzqqx');
  expect(dialog.textContent).toContain('Nothing here says');
  await act(async () => root.unmount());
});
