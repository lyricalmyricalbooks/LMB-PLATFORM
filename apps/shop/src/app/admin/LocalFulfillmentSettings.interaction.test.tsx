// @vitest-environment jsdom
import React, { act, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { beforeEach, expect, it, vi } from 'vitest';
const { getSettings, updateLocalFulfillment } = vi.hoisted(() => ({ getSettings: vi.fn(), updateLocalFulfillment: vi.fn() }));
vi.mock('./api', () => ({ adminApi: { getSettings, updateLocalFulfillment } }));
import { PICKUP_WORDS } from './pickupHome';
import { LocalFulfillmentSettings, useLocalFulfillmentDraft } from './LocalFulfillmentSettings';
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const VANCOUVER = { street: '1 Example Lane', city: 'Vancouver', state: 'BC', zip: 'V6B 1A1', country: 'Canada' };
let container: HTMLDivElement;
beforeEach(() => { container = document.createElement('div'); document.body.replaceChildren(container); getSettings.mockReset(); });
it('blocks all configuration editing while initial settings are loading', async () => {
  getSettings.mockReturnValue(new Promise(() => {}));
  const root = createRoot(container);
  await act(async () => { root.render(<LocalFulfillmentSettings />); });
  const add = Array.from(container.querySelectorAll('button')).find(b => b.textContent === 'Add pickup location')!;
  expect(add.matches(':disabled')).toBe(true);
  expect(container.querySelector<HTMLButtonElement>('[role="switch"]')!.matches(':disabled')).toBe(true);
  await act(async () => root.unmount());
});
it('repairs malformed disabled addresses without a render crash', async () => {
  getSettings.mockResolvedValue({ localFulfillment: { enabled: false, pickupLocations: [{ id: 'old', enabled: false, name: 'Old', price: 0, address: null }], deliveryZones: [] } });
  const root = createRoot(container);
  await act(async () => { root.render(<LocalFulfillmentSettings />); });
  expect(container.textContent).toContain('Street address');
  await act(async () => root.unmount());
});

it('keeps unsaved records when the parent switches Shipping views', async () => {
  getSettings.mockResolvedValue({ localFulfillment: { enabled: false, pickupLocations: [], deliveryZones: [] } });
  function ShippingViews() {
    const draft = useLocalFulfillmentDraft();
    const [local, setLocal] = useState(true);
    return <><button onClick={() => setLocal(value => !value)}>Switch view</button>{local ? <LocalFulfillmentSettings draft={draft} /> : <p>Overview</p>}</>;
  }
  const root = createRoot(container);
  await act(async () => root.render(<ShippingViews />));
  const button = (label: string) => Array.from(container.querySelectorAll('button')).find(b => b.textContent === label)!;
  await act(async () => button('Add pickup location').click());
  expect(container.textContent).toContain('Name shoppers see');
  await act(async () => button('Switch view').click());
  expect(container.textContent).toContain('Overview');
  await act(async () => button('Switch view').click());
  expect(container.textContent).toContain('Name shoppers see');
  expect(getSettings).toHaveBeenCalledTimes(1);
  await act(async () => root.unmount());
});
it('does not accept edits before delayed settings arrive', async () => {
  let resolve: (value: any) => void = () => {};
  getSettings.mockReturnValue(new Promise(done => { resolve = done; }));
  const root = createRoot(container);
  await act(async () => root.render(<LocalFulfillmentSettings />));
  const add = Array.from(container.querySelectorAll('button')).find(b => b.textContent === 'Add pickup location')!;
  await act(async () => add.click());
  expect(container.textContent).not.toContain('Name shoppers see');
  await act(async () => resolve({ localFulfillment: { enabled: false, pickupLocations: [], deliveryZones: [] } }));
  expect(add.matches(':disabled')).toBe(false);
  await act(async () => add.click());
  expect(container.textContent).toContain('Name shoppers see');
  await act(async () => root.unmount());
});

it('one switch turns on free pickup in the shop’s own city and saves it without a street', async () => {
  const { adminApi } = await import('./api');
  getSettings.mockResolvedValue({ location: VANCOUVER, localFulfillment: { enabled: false, pickupLocations: [], deliveryZones: [] } });
  const root = createRoot(container);
  await act(async () => root.render(<LocalFulfillmentSettings />));
  const quick = Array.from(container.querySelectorAll<HTMLElement>('[role="switch"]')).find(el => el.closest('label, div')?.textContent?.includes('Free local pickup'))!;
  await act(async () => quick.click());
  const saved = (adminApi.updateLocalFulfillment as any).mock.calls.at(-1)[0];
  expect(saved.enabled).toBe(true);
  expect(saved.pickupLocations[0]).toMatchObject({ enabled: true, price: 0, postalPrefixes: [], address: { street: '', city: 'Vancouver', state: 'BC', country: 'Canada' } });
  await act(async () => root.unmount());
});

it('the quick pickup switch saves only itself, not other unsaved edits', async () => {
  getSettings.mockResolvedValue({ location: VANCOUVER, localFulfillment: { enabled: false, pickupLocations: [], deliveryZones: [] } });
  updateLocalFulfillment.mockReset().mockImplementation(async (config: unknown) => config);
  const root = createRoot(container);
  await act(async () => root.render(<LocalFulfillmentSettings />));
  const button = (label: string) => Array.from(container.querySelectorAll('button')).find(b => b.textContent === label)!;
  await act(async () => button('Add delivery zone').click());
  const quick = container.querySelector<HTMLButtonElement>('[role="switch"]')!;
  await act(async () => quick.click());
  expect(updateLocalFulfillment).toHaveBeenCalledTimes(1);
  const savedConfig = updateLocalFulfillment.mock.calls[0][0];
  expect(savedConfig.deliveryZones).toEqual([]);
  expect(savedConfig.pickupLocations[0].enabled).toBe(true);
  // The unsaved delivery zone is still on screen, waiting for Save.
  expect(container.textContent).toContain('Smallest order');
  await act(async () => root.unmount());
});

const show = async (settings: any) => {
  getSettings.mockResolvedValue(settings);
  updateLocalFulfillment.mockReset().mockImplementation(async (config: unknown) => config);
  const root = createRoot(container);
  await act(async () => root.render(<LocalFulfillmentSettings />));
  return root;
};
const field = <T extends HTMLElement>(label: string) => container.querySelector<T>(`#${CSS.escape(Array.from(container.querySelectorAll('label')).find(l => l.textContent?.startsWith(label))!.getAttribute('for')!)}`)!;
const type = async (el: HTMLElement, value: string) => act(async () => {
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value')!.set!.call(el, value);
  el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
});
const pickup = (over: any = {}) => ({ id: 'p1', enabled: true, name: 'Local pickup', price: 0, postalPrefixes: [], address: { street: '', city: 'Vancouver', state: 'BC', zip: '', country: 'Canada' }, ...over });

it('asks a shop with no address yet where its pickup is, and saves nothing until it says', async () => {
  const root = await show({ localFulfillment: { enabled: false, pickupLocations: [], deliveryZones: [] } });
  await act(async () => container.querySelector<HTMLButtonElement>('[role="switch"]')!.click());
  expect(updateLocalFulfillment).not.toHaveBeenCalled();
  expect(container.textContent).toContain('Add the city and province of your pickup spot below');
  expect(container.textContent).not.toMatch(/toronto/i);
  await type(field('City'), 'Halifax');
  await type(field('Province'), 'Nova Scotia');
  expect(container.textContent).not.toContain('Fix before saving');
  await act(async () => root.unmount());
});

it('offers the area near the shop, and keeps commas in the owner’s own list', async () => {
  const root = await show({ location: VANCOUVER, localFulfillment: { enabled: true, pickupLocations: [pickup()], deliveryZones: [] } });
  const who = () => field<HTMLSelectElement>('Who can choose pickup');
  expect(who().value).toBe('everyone');
  expect(who().textContent).toContain('V6 postal codes');
  await type(who(), 'near');
  expect(who().value).toBe('near');
  await type(who(), 'custom');
  const list = () => field<HTMLTextAreaElement>('Pickup postal areas');
  expect(list().value).toBe('V6');
  await type(list(), 'V6,');
  expect(list().value).toBe('V6,');
  await type(list(), 'V6, V5');
  expect(list().value).toBe('V6, V5');
  // An emptied list would mean everyone, so it can't be saved as one.
  await type(list(), '');
  expect(container.textContent).toContain('List at least one area');
  await act(async () => root.unmount());
});

it('reads a saved Toronto pickup as it was, and an American shop in ZIP codes', async () => {
  let root = await show({ location: { ...VANCOUVER, city: 'Toronto', state: 'ON', zip: 'M5V 2T6' }, localFulfillment: { enabled: true, pickupLocations: [pickup({ postalPrefixes: ['M'] })], deliveryZones: [] } });
  expect(field<HTMLSelectElement>('Who can choose pickup').value).toBe('near');
  await act(async () => root.unmount());
  root = await show({ location: { city: 'Toronto', state: 'ON' }, localFulfillment: { enabled: true, pickupLocations: [pickup({ postalPrefixes: ['M'] })], deliveryZones: [] } });
  expect(field<HTMLTextAreaElement>('Pickup postal areas').value).toBe('M');
  await act(async () => root.unmount());
  root = await show({ location: { city: 'Portland', state: 'OR', zip: '97205', country: 'United States' }, localFulfillment: { enabled: true, pickupLocations: [pickup()], deliveryZones: [] } });
  expect(field<HTMLSelectElement>('Who can choose pickup').textContent).toContain('972 ZIP codes');
  await act(async () => root.unmount());
});

it('folds away what is optional until a pickup spot has some of it', async () => {
  const fold = () => container.querySelector('.rp-fold')!;
  let root = await show({ location: VANCOUVER, localFulfillment: { enabled: true, pickupLocations: [pickup({ hours: '', estimate: '', instructions: PICKUP_WORDS })], deliveryZones: [] } });
  expect(fold().getAttribute('data-open')).toBe('false');
  expect(fold().contains(field('Opening hours'))).toBe(true);
  expect(fold().contains(field('Name shoppers see'))).toBe(false);
  await act(async () => root.unmount());
  root = await show({ location: VANCOUVER, localFulfillment: { enabled: true, pickupLocations: [pickup({ hours: 'Monday to Friday, 9 to 5' })], deliveryZones: [] } });
  expect(fold().getAttribute('data-open')).toBe('true');
  await act(async () => root.unmount());
});

it('marks nothing while a new spot is filled in, then names each missing part at its box when saving', async () => {
  const root = await show({ location: VANCOUVER, localFulfillment: { enabled: true, pickupLocations: [pickup()], deliveryZones: [] } });
  const press = (label: string) => act(async () => { Array.from(container.querySelectorAll('button')).find(b => b.textContent === label)!.click(); });
  await press('Add delivery zone');
  expect(container.querySelector('[aria-invalid="true"]')).toBeNull();
  expect(container.textContent).not.toContain('Fix before saving');
  await press('Save changes');
  expect(updateLocalFulfillment).not.toHaveBeenCalled();
  expect(container.querySelector('.lf-fix')!.textContent).toBe('New delivery zone: add a name for shoppers to see.New delivery zone: list at least one area you deliver to.');
  await type(field('Postal areas'), 'V6B, hello');
  expect(container.querySelector('.lf-fix')!.textContent).toContain('check hello');
  await act(async () => root.unmount());
});

it('says a broken saved setting is hiding pickup at checkout, and where to fix it', async () => {
  const root = await show({ location: VANCOUVER, localFulfillment: { enabled: true, pickupLocations: [{ id: 'front', enabled: true }], deliveryZones: [] } });
  expect(container.textContent).toContain('hidden at checkout');
  expect(Array.from(container.querySelectorAll('.lf-fix button')).map(b => b.textContent)).toEqual(['New pickup spot: add a name for shoppers to see.', "New pickup spot: add a fee, or 0 if it's free.", 'New pickup spot: add the province. It sets the tax.']);
  await act(async () => root.unmount());
});

it('shows what somebody else saved meanwhile, so the next save here keeps it', async () => {
  const spot = (id: string, name: string) => ({ id, enabled: true, name, price: 0, address: VANCOUVER, postalPrefixes: [], postalCodes: [] });
  const zone = { id: 'theirs', enabled: true, name: 'Their zone', price: 5, minimumSubtotal: 0, postalPrefixes: ['V6B'], postalCodes: [] };
  getSettings.mockResolvedValue({ location: VANCOUVER, localFulfillment: { enabled: true, pickupLocations: [spot('p', 'Studio')], deliveryZones: [] } });
  // The other person's zone is in the shop by the time this page saves: the answer has it, as api.ts gives it back.
  updateLocalFulfillment.mockReset().mockImplementation(async (next: any) => ({ ...next, deliveryZones: next.deliveryZones.length ? next.deliveryZones : [zone] }));
  const root = createRoot(container);
  const type = async (value: string) => { const box = Array.from(container.querySelectorAll('input')).find(i => /^Studio/.test(i.value))!; await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(box, value); box.dispatchEvent(new Event('input', { bubbles: true })); }); };
  const press = async (label: RegExp) => { const b = Array.from(document.querySelectorAll('button')).filter(x => label.test(x.textContent || '')).at(-1)!; await act(async () => b.click()); };
  await act(async () => root.render(<LocalFulfillmentSettings />));
  await type('Studio one'); await press(/^Save/);
  expect(updateLocalFulfillment).toHaveBeenCalledTimes(1);
  expect(container.textContent).toContain('Their zone');
  await type('Studio two'); await press(/^Save/);
  expect(updateLocalFulfillment.mock.calls.at(-1)![0]).toMatchObject({ pickupLocations: [{ name: 'Studio two' }], deliveryZones: [{ id: 'theirs' }] });
  await act(async () => root.unmount());
});
