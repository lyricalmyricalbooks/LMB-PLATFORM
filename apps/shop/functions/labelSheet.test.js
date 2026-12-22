import { describe, expect, test, vi } from 'vitest';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { PDFDocument } = require('pdf-lib');
const { labelSheet, isShippoLabel } = require('./labelSheet');

const onePage = async () => { const d = await PDFDocument.create(); d.addPage([288, 432]); return d.save(); };
const dbOf = (orders) => ({ collection: () => ({ doc: (id) => ({ get: async () => ({ data: () => orders[id] }) }) }) });
const url = (n) => `https://shippo-delivery.s3.amazonaws.com/label-${n}.pdf`;

describe('one PDF of several labels', () => {
  test('joins the labels of the chosen orders, one page each', async () => {
    const pdf = await onePage();
    const fetched = vi.fn(async () => ({ ok: true, arrayBuffer: async () => pdf }));
    const result = await labelSheet(dbOf({ a: { labelUrl: url(1) }, b: { labelUrl: url(2) } }), ['a', 'b', 'a'], fetched);
    expect(result.status).toBe(200);
    expect((await PDFDocument.load(result.pdf)).getPageCount()).toBe(2);
    expect(fetched).toHaveBeenCalledTimes(2);
  });

  test('fetches only Shippo links', async () => {
    expect(isShippoLabel('https://deliver.goshippo.com/x.pdf')).toBe(true);
    for (const bad of ['http://goshippo.com/x', 'https://goshippo.com.evil.example/x', 'https://169.254.169.254/', 'https://goshippo.com:8443/x', '']) expect(isShippoLabel(bad)).toBe(false);
    const fetched = vi.fn();
    expect((await labelSheet(dbOf({ a: { labelUrl: 'https://evil.example/x.pdf' } }), ['a'], fetched)).status).toBe(409);
    expect(fetched).not.toHaveBeenCalled();
  });

  test('refuses nothing, or too many', async () => {
    expect((await labelSheet(dbOf({}), [], vi.fn())).status).toBe(400);
    expect((await labelSheet(dbOf({}), Array.from({ length: 51 }, (_, i) => `o${i}`), vi.fn())).status).toBe(400);
  });
});
