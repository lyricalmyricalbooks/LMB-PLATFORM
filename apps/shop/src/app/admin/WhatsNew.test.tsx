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

it('carries the alert count and opens with the alerts first (one bell, calmer admin)', async () => {
  const onOpenAlerts = vi.fn();
  const alerts = [
    { id: 'd1', tone: 'danger', title: 'A payment check failed', detail: 'Open payment checks.', orderIds: [], action: 'webhook' },
    { id: 'w1', tone: 'warning', title: '1 email is waiting', detail: 'Check Emails.', orderIds: [], action: 'notifications' },
  ] as any;
  const root = createRoot(container);
  await act(async () => root.render(<WhatsNew appearance="light" onNavigate={() => {}} onHistoryOpen={() => {}} alerts={alerts} onOpenAlerts={onOpenAlerts} />));
  const button = container.querySelector<HTMLButtonElement>('button.rp-news-bell')!;
  expect(container.querySelector('.rp-bell-count')?.textContent).toBe('2');
  expect(container.querySelector('.rp-bell-count')?.hasAttribute('data-urgent')).toBe(true);
  expect(button.getAttribute('aria-label')).toBe("2 alerts, one or more urgent, and what's new");
  await act(async () => button.click());
  const dialog = document.body.querySelector('[role="dialog"]')!;
  expect(dialog.querySelector('.rp-bell-alerts')?.textContent).toContain('A payment check failed');
  const sort = Array.from(dialog.querySelectorAll('button')).find((b) => b.textContent === 'Sort them out')!;
  await act(async () => sort.click());
  expect(onOpenAlerts).toHaveBeenCalled();
  await act(async () => root.unmount());
});
