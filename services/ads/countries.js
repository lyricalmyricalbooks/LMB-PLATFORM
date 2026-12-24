// Each country's ISO 3166-1 number: Google's own number for a country is 2000 more than it.
const NUMBERS = Object.freeze({
  AE: 784, AR: 32, AT: 40, AU: 36, BE: 56, BG: 100, BR: 76, CA: 124, CH: 756, CL: 152, CO: 170, CR: 188, CY: 196, CZ: 203, DE: 276, DK: 208,
  EE: 233, ES: 724, FI: 246, FR: 250, GB: 826, GR: 300, HK: 344, HR: 191, HU: 348, IE: 372, IL: 376, IN: 356, IS: 352, IT: 380, JP: 392, KR: 410,
  LT: 440, LU: 442, LV: 428, MT: 470, MX: 484, MY: 458, NL: 528, NO: 578, NZ: 554, PE: 604, PH: 608, PL: 616, PT: 620, RO: 642, SA: 682, SE: 752,
  SG: 702, SI: 705, SK: 703, TH: 764, TR: 792, TW: 158, US: 840, VN: 704, ZA: 710,
});
export const countryNumber = (code) => NUMBERS[code] ?? null;
