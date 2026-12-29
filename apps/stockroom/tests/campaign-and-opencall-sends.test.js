// Campaigns and Open Call bulk emails, pressed the way the screen presses them, with the sender faked.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadApp } from './helpers/load-app.js';
import { ocDefaultTemplates, ocFreshTemplate, ocMergeTemplate } from '../src/lib/opencall.js';

const SHEET = 'https://script.google.com/macros/s/abc/exec';
const $ = id => document.getElementById(id);
const person = (id, more = {}) => ({ id, name: id, email: `${id}@readers.test`, photos: [], ...more });
let app, sent, refuse;

beforeAll(async () => {
  app = await loadApp({ storage: { 'lm-invoice-settings': JSON.stringify({ name: 'Moth Press', email: 'hello@mothpress.test' }), 'lm-sheets-url': SHEET } });
}, 30000);

beforeEach(async () => {
  sent = [];
  refuse = new Set();
  vi.stubGlobal('fetch', vi.fn(async (_url, opts) => {
    const { action, payload } = JSON.parse(opts?.body || '{}');
    if (action !== 'sendcampaignemail') return new Response(JSON.stringify({ ok: true }));
    if (refuse.has(payload.to)) return new Response(JSON.stringify({ error: 'mailbox full' }));
    sent.push(payload);
    return new Response(JSON.stringify({ ok: true, threadId: 't-' + payload.to }));
  }));
  app.cloud.settings.mailingList = { subs: Object.fromEntries(['ana', 'bo', 'cy'].map(n => [`${n}@readers.test`, { email: `${n}@readers.test`, name: n, added: '2026-12-01' }])), autoAdd: false, removed: {} };
  app.cloud.settings.customerSuppress = { emails: ['cy@readers.test'] };
  app.cloud.settings.campaigns = [{ id: 'd1', status: 'draft', subject: 'News', body: 'Hi {{name}}', segment: 'all-curated', replyTo: 'owner@example.com', createdAt: '2026-12-01' }];
  const customers = await import('../src/features/customers.js');
  await customers.loadCustomerSuppression(); await customers.loadMailingList(); await customers.loadCampaigns();
});
afterEach(() => { if ($('c-force-mock')) $('c-force-mock').checked = false; });

const yes = async () => { await app.settle(); app.answerConfirm(true); };
async function sendDraft(change = () => {}) {
  await window.editCampaignDraft('d1');
  change();
  const going = window.sendCampaignLaunch();
  await yes();
  await going;
  await vi.waitFor(() => expect($('c-send-finished-summary')).not.toBeNull(), { timeout: 5000 });
  await app.settle();
}
const campaigns = () => app.cloud.settings.campaigns;

describe('a campaign', () => {
  it('replies to the shop, skips who unsubscribed, and is filed as sent', async () => {
    await sendDraft();
    expect(sent.map(m => m.to)).toEqual(['ana@readers.test', 'bo@readers.test']);
    expect(sent[0].replyTo).toBe('hello@mothpress.test');
    expect(sent[0].body).toContain('a customer of Moth Press');
    expect(campaigns()).toHaveLength(1);
    expect(campaigns()[0]).toMatchObject({ status: 'sent', stats: { total: 2, success: 2, failed: 0 } });
  });

  it('keeps the draft and says so when nothing went out, then files it once a retry works', async () => {
    refuse = new Set(['ana@readers.test', 'bo@readers.test']);
    await sendDraft();
    expect(campaigns().map(c => c.status)).toEqual(['draft']);
    expect(app.toast()).toMatch(/No emails went out/);
    refuse.clear();
    await window.retryCampaignEmail(0);
    expect(campaigns()).toHaveLength(1);
    expect(campaigns()[0]).toMatchObject({ status: 'sent', stats: { success: 1, failed: 1 } });
    await window.retryCampaignEmail(1);
    expect(campaigns()[0].stats).toMatchObject({ success: 2, failed: 0 });
  });

  it('keeps what was changed in the draft just before a send that failed', async () => {
    refuse = new Set(['ana@readers.test', 'bo@readers.test']);
    await sendDraft(() => { $('c-subject').value = 'Newer news'; });
    expect(campaigns()).toHaveLength(1);
    expect(campaigns()[0]).toMatchObject({ id: 'd1', status: 'draft', subject: 'Newer news', replyTo: 'hello@mothpress.test' });
  });

  it('a practice run sends nothing and leaves the draft', async () => {
    $('c-force-mock').checked = true;
    await sendDraft();
    expect(sent).toEqual([]);
    expect(campaigns().map(c => c.status)).toEqual(['draft']);
  });

  it('is not sent without an address replies can reach', async () => {
    await window.editCampaignDraft('d1');
    $('c-replyto').value = 'owner@example.com';
    await window.sendCampaignLaunch();
    expect(app.toast()).toMatch(/replies should go/);
    expect(sent).toEqual([]);
  });

  it('a draft to one person opens with that person still chosen', async () => {
    app.cloud.settings.campaigns[0].segment = 'single-target:ana@readers.test';
    await (await import('../src/features/customers.js')).loadCampaigns();
    await sendDraft();
    expect(sent.map(m => m.to)).toEqual(['ana@readers.test']);
  });
});

describe('open call bulk emails', () => {
  let oc;
  beforeEach(async () => {
    oc = await import('../src/features/opencall.js');
    app.cloud.settings.openCalls = { activeProjectId: 'p', projects: { p: { id: 'p', title: 'Night Garden', createdAt: '2026-12-01',
      templates: ocDefaultTemplates('Moth Press'), contributors: [person('ana'), person('bo'), person('cy'), person('di', { undeliverable: true })] } } };
    await oc.loadOpenCalls();
    window.openOcBulkModal();
    $('oc-bulk-delay').value = '0';
  });
  const people = () => Object.fromEntries(app.cloud.settings.openCalls.projects.p.contributors.map(c => [c.id, !!c.selectionSent]));
  const listed = () => [...document.querySelectorAll('.oc-bulk-recipient-check')].map(b => b.value);

  it('leaves out who unsubscribed or bounced', () => { expect(listed()).toEqual(['ana', 'bo']); });

  it('a retry emails only the one that failed', async () => {
    refuse.add('bo@readers.test');
    let going = window.sendOcBulkEmails(false); await yes(); await going;
    expect(sent.map(m => m.to)).toEqual(['ana@readers.test']);
    refuse.clear();
    going = window.sendOcBulkEmails(true); await yes(); await going;
    expect(sent.map(m => m.to)).toEqual(['ana@readers.test', 'bo@readers.test']);
    expect(people()).toMatchObject({ ana: true, bo: true });
  });

  it('remembers each person as soon as theirs is sent', async () => {
    const real = window.fetch;
    let seen = null;
    vi.stubGlobal('fetch', vi.fn(async (url, opts) => { if (String(opts?.body).includes('bo@readers.test')) seen = people(); return real(url, opts); }));
    const going = window.sendOcBulkEmails(false); await yes(); await going;
    expect(seen.ana).toBe(true);
  });

  it('changing the step keeps the practice run on, and what was typed', () => {
    $('oc-bulk-simulate-toggle').checked = true;
    $('oc-bulk-replyto').value = 'me@mothpress.test';
    $('oc-bulk-stage').value = 'cmykSent';
    window.onOcBulkStageChange('cmykSent');
    expect($('oc-bulk-simulate-toggle').checked).toBe(true);
    expect($('oc-bulk-replyto').value).toBe('me@mothpress.test');
    window.closeOcBulkModal(); window.openOcBulkModal();
    expect($('oc-bulk-simulate-toggle').checked).toBe(false);
  });
});

describe('the emails a project starts with', () => {
  it('name the shop and offer no code or link of their own', () => {
    const all = JSON.stringify(ocDefaultTemplates('Moth Press'));
    expect(all).not.toMatch(/Your Press|LMB|50%|http/);
    expect(all.match(/Warm regards,\\nMoth Press/g)).toHaveLength(5);
    expect(JSON.stringify(ocDefaultTemplates())).not.toMatch(/Your Press/);
  });
  it('replace the old untouched ones, and never the owner’s words', () => {
    const fresh = ocDefaultTemplates('Moth Press').preorderSent;
    const old = { subject: '[Pre-orders Open] Your Press Collective Project - T', body: 'Hi {{name}},\n\nWe are thrilled to announce that pre-orders for the collective project are now officially open!\n\nAs selected contributor, you receive a special 50% discount on any number of copies. Use code LMBCOLLECTIVE at checkout:\nhttps://www.yourpress.example/product/collective-photobook\n\nThank you for being part of this project!\n\nWarm regards,\nYour Press' };
    expect(ocFreshTemplate('preorderSent', old, 'T', fresh)).toBe(fresh);
    const mine = { ...old, body: old.body + '\nPS' };
    expect(ocFreshTemplate('preorderSent', mine, 'T', fresh)).toBe(mine);
  });
  it('a name with a dollar sign stays a name', () => {
    expect(ocMergeTemplate('Hi {{name}}', { name: 'A$&B' })).toBe('Hi A$&B');
  });
});
