// Pick-up and local delivery as Settings and the Helper edit them: every field there, a broken number as NaN so the
// page's own check catches it (LocalFulfillmentSettings.tsx, helper/finishDelivery.ts).
import type { LocalFulfillmentConfig } from '../../shared/localFulfillment';

export function readLocalFulfillment(raw: any): LocalFulfillmentConfig {
  const text = (value: unknown) => typeof value === 'string' ? value : '';
  const records = (value: unknown) => Array.isArray(value) ? value : [];
  const common = (record: any) => ({ ...record, id: text(record?.id) || crypto.randomUUID(), enabled: record?.enabled === true, name: text(record?.name), price: typeof record?.price === 'number' ? record.price : NaN, instructions: text(record?.instructions), estimate: text(record?.estimate) });
  return { enabled: raw.enabled === true, pickupLocations: records(raw.pickupLocations).map(record => ({ ...common(record), hours: text(record?.hours), postalPrefixes: records(record?.postalPrefixes).map(text), address: Object.fromEntries(['street', 'city', 'state', 'zip', 'country'].map(field => [field, text(record?.address?.[field])])) as any })), deliveryZones: records(raw.deliveryZones).map(record => ({ ...common(record), minimumSubtotal: typeof record?.minimumSubtotal === 'number' ? (record as any).minimumSubtotal : NaN, postalPrefixes: records(record?.postalPrefixes).map(text), postalCodes: records(record?.postalCodes).map(text) })) };
}
