// What stops pickup and local delivery from being saved, said at the box it is about. checkout's own check
// (validateLocalFulfillment) decides; this only finds the box and gives it plain words (LocalFulfillmentSettings.tsx).
import { validateLocalFulfillment, type LocalFulfillmentConfig } from '../../shared/localFulfillment';

export type LocalField = 'name' | 'price' | 'state' | 'zip' | 'areas' | 'codes' | 'minimum' | 'page';
export type LocalProblem = { id: string; field: LocalField; /** At the box. */ text: string; /** In the list, with the place it is about. */ line: string };
export const boxId = (id: string, field: LocalField) => `local-${id}-${field}`;

const AREA = { postalPrefixes: ['V6B'], postalCodes: [] };
const ADDRESS = { street: '', city: '', state: 'BC', zip: '', country: 'Canada' };
/** Whether checkout takes this spot or zone, with everything but `part` known to be good. */
const pickupTakes = (part: any) => !validateLocalFulfillment({ enabled: true, deliveryZones: [], pickupLocations: [{ id: 'x', enabled: true, name: 'x', price: 0, address: ADDRESS, ...part }] }).length;
const zoneTakes = (part: any) => !validateLocalFulfillment({ enabled: true, pickupLocations: [], deliveryZones: [{ id: 'x', enabled: true, name: 'x', price: 0, minimumSubtotal: 0, ...AREA, ...part }] }).length;
const unread = (codes: string[]) => `Check ${codes.slice(0, 3).join(', ')}${codes.length > 3 ? ` and ${codes.length - 3} more` : ''}. ${codes.length === 1 ? "It isn't" : "They aren't"} a code we can read.`;

export function localProblems(config: LocalFulfillmentConfig, words: { region: string; code: string }, unlisted: (id: string) => boolean = () => false): LocalProblem[] {
  const out: LocalProblem[] = [];
  const add = (record: { id: string; name?: string }, blank: string, field: LocalField, text: string) => out.push({ id: record.id, field, text, line: `${record.name?.trim() || blank}: ${text.charAt(0).toLowerCase()}${text.slice(1)}` });
  const both = (r: any, blank: string, takes: (part: any) => boolean) => {
    if (!takes({ name: r.name })) add(r, blank, 'name', r.name?.trim() ? 'Use a shorter name.' : 'Add a name for shoppers to see.');
    if (!takes({ price: r.price })) add(r, blank, 'price', "Add a fee, or 0 if it's free.");
  };
  for (const r of config.pickupLocations) {
    const blank = 'New pickup spot', areas = r.postalPrefixes ?? [];
    both(r, blank, pickupTakes);
    if (r.enabled && !pickupTakes({ address: r.address })) {
      if (!r.address.state.trim()) add(r, blank, 'state', `Add the ${words.region}. It sets the tax.`);
      else if (r.address.zip.trim() && pickupTakes({ address: { ...r.address, zip: '' } })) add(r, blank, 'zip', `Check the ${words.code}, or leave it empty.`);
      else add(r, blank, 'state', `Check the ${words.region} and the country.`);
    }
    const wrong = areas.filter((a) => !pickupTakes({ postalPrefixes: [a] }));
    if (wrong.length) add(r, blank, 'areas', unread(wrong));
    else if (unlisted(r.id)) add(r, blank, 'areas', 'List at least one area, or choose Everyone.');
  }
  for (const r of config.deliveryZones) {
    const blank = 'New delivery zone';
    both(r, blank, zoneTakes);
    if (!zoneTakes({ minimumSubtotal: r.minimumSubtotal })) add(r, blank, 'minimum', 'Add an amount, or 0 for none.');
    const areas = r.postalPrefixes.filter((a) => !zoneTakes({ postalPrefixes: [a] })), codes = r.postalCodes.filter((c) => !zoneTakes({ postalPrefixes: [], postalCodes: [c] }));
    if (!r.postalPrefixes.length && !r.postalCodes.length) add(r, blank, 'areas', 'List at least one area you deliver to.');
    if (areas.length) add(r, blank, 'areas', unread(areas));
    if (codes.length) add(r, blank, 'codes', unread(codes));
  }
  // Something checkout refuses that no box here shows, such as a list that is too long.
  if (!out.length && validateLocalFulfillment(config).length) out.push({ id: '', field: 'page', text: '', line: "Something here can't be saved. Shorten long lists and long instructions, then try again." });
  return out;
}
