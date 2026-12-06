// GENERATED from src/shared/postalRegion.ts by scripts/build-shared.mjs. Do not edit: change the .ts and run the script.
"use strict";
// Guess the state / province from a postal code so shoppers don't have to pick it.
Object.defineProperty(exports, "__esModule", { value: true });
exports.REGION_LIST_COUNTRIES = void 0;
exports.cleanRegion = cleanRegion;
exports.provinceFromPostal = provinceFromPostal;
exports.regionsFor = regionsFor;
exports.regionNoun = regionNoun;
const CA_FIRST_LETTER = {
    A: "NL", B: "NS", C: "PE", E: "NB", G: "QC", H: "QC", J: "QC",
    K: "ON", L: "ON", M: "ON", N: "ON", P: "ON", R: "MB", S: "SK",
    T: "AB", V: "BC", Y: "YT",
};
// [first 3-digit prefix, last prefix, state] — USPS ZIP prefix ranges.
const US_ZIP3 = [
    [5, 5, "NY"], [6, 9, "PR"], [10, 27, "MA"], [28, 29, "RI"], [30, 38, "NH"], [39, 49, "ME"],
    [50, 59, "VT"], [60, 69, "CT"], [70, 89, "NJ"], [100, 149, "NY"], [150, 196, "PA"],
    [197, 199, "DE"], [200, 200, "DC"], [201, 201, "VA"], [202, 205, "DC"], [206, 219, "MD"], [220, 246, "VA"], [247, 268, "WV"],
    [270, 289, "NC"], [290, 299, "SC"], [300, 319, "GA"], [320, 349, "FL"], [350, 369, "AL"],
    [370, 385, "TN"], [386, 397, "MS"], [398, 399, "GA"], [400, 427, "KY"], [430, 459, "OH"],
    [460, 479, "IN"], [480, 499, "MI"], [500, 528, "IA"], [530, 549, "WI"], [550, 567, "MN"],
    [569, 569, "DC"], [570, 577, "SD"], [580, 588, "ND"], [590, 599, "MT"], [600, 629, "IL"],
    [630, 658, "MO"], [660, 679, "KS"], [680, 693, "NE"], [700, 715, "LA"], [716, 729, "AR"],
    [730, 749, "OK"], [750, 799, "TX"], [800, 816, "CO"], [820, 831, "WY"], [832, 838, "ID"],
    [840, 847, "UT"], [850, 865, "AZ"], [870, 884, "NM"], [885, 885, "TX"], [889, 898, "NV"],
    [900, 961, "CA"], [967, 968, "HI"], [970, 979, "OR"], [980, 994, "WA"], [995, 999, "AK"],
];
const PLACEHOLDERS = new Set(["please select", "select", "select one", "choose", "-", "—"]);
/** Treat leftover dropdown placeholders ("Please select") as empty. */
function cleanRegion(value) {
    const v = (value || "").trim();
    return PLACEHOLDERS.has(v.toLowerCase()) ? "" : v;
}
/** Returns a 2-letter state/province code, or "" when it can't tell. */
function provinceFromPostal(country, postal) {
    const code = (postal || "").trim().toUpperCase();
    const c = (country || "").trim().toLowerCase();
    if (c === "canada" || c === "ca") {
        if (!/^[A-Z]\d[A-Z]/.test(code))
            return "";
        if (code[0] === "X")
            return code.startsWith("X0A") || code.startsWith("X0B") || code.startsWith("X0C") ? "NU" : "NT";
        return CA_FIRST_LETTER[code[0]] || "";
    }
    if (c === "united states" || c === "us" || c === "usa") {
        const m = code.match(/^(\d{3})\d{2}/);
        if (!m)
            return "";
        const n = Number(m[1]);
        return US_ZIP3.find(([lo, hi]) => n >= lo && n <= hi)?.[2] || "";
    }
    return "";
}
const CA_REGIONS = [
    ["AB", "Alberta"], ["BC", "British Columbia"], ["MB", "Manitoba"], ["NB", "New Brunswick"],
    ["NL", "Newfoundland and Labrador"], ["NS", "Nova Scotia"], ["NT", "Northwest Territories"],
    ["NU", "Nunavut"], ["ON", "Ontario"], ["PE", "Prince Edward Island"], ["QC", "Quebec"],
    ["SK", "Saskatchewan"], ["YT", "Yukon"],
];
const US_REGIONS = [
    ["AL", "Alabama"], ["AK", "Alaska"], ["AZ", "Arizona"], ["AR", "Arkansas"], ["CA", "California"],
    ["CO", "Colorado"], ["CT", "Connecticut"], ["DE", "Delaware"], ["DC", "District of Columbia"],
    ["FL", "Florida"], ["GA", "Georgia"], ["HI", "Hawaii"], ["ID", "Idaho"], ["IL", "Illinois"],
    ["IN", "Indiana"], ["IA", "Iowa"], ["KS", "Kansas"], ["KY", "Kentucky"], ["LA", "Louisiana"],
    ["ME", "Maine"], ["MD", "Maryland"], ["MA", "Massachusetts"], ["MI", "Michigan"], ["MN", "Minnesota"],
    ["MS", "Mississippi"], ["MO", "Missouri"], ["MT", "Montana"], ["NE", "Nebraska"], ["NV", "Nevada"],
    ["NH", "New Hampshire"], ["NJ", "New Jersey"], ["NM", "New Mexico"], ["NY", "New York"],
    ["NC", "North Carolina"], ["ND", "North Dakota"], ["OH", "Ohio"], ["OK", "Oklahoma"], ["OR", "Oregon"],
    ["PA", "Pennsylvania"], ["PR", "Puerto Rico"], ["RI", "Rhode Island"], ["SC", "South Carolina"],
    ["SD", "South Dakota"], ["TN", "Tennessee"], ["TX", "Texas"], ["UT", "Utah"], ["VT", "Vermont"],
    ["VA", "Virginia"], ["WA", "Washington"], ["WV", "West Virginia"], ["WI", "Wisconsin"], ["WY", "Wyoming"],
];
// More countries with a fixed list, as Shopify's checkout has them (5 December 2026): ISO 3166-2 codes after the dash.
const AU_REGIONS = [
    ["ACT", "Australian Capital Territory"], ["NSW", "New South Wales"], ["NT", "Northern Territory"], ["QLD", "Queensland"],
    ["SA", "South Australia"], ["TAS", "Tasmania"], ["VIC", "Victoria"], ["WA", "Western Australia"],
];
const NZ_REGIONS = [
    ["AUK", "Auckland"], ["BOP", "Bay of Plenty"], ["CAN", "Canterbury"], ["CIT", "Chatham Islands"], ["GIS", "Gisborne"],
    ["HKB", "Hawke's Bay"], ["MWT", "Manawatū-Whanganui"], ["MBH", "Marlborough"], ["NSN", "Nelson"], ["NTL", "Northland"],
    ["OTA", "Otago"], ["STL", "Southland"], ["TKI", "Taranaki"], ["TAS", "Tasman"], ["WKO", "Waikato"], ["WGN", "Wellington"],
    ["WTC", "West Coast"],
];
const MX_REGIONS = [
    ["AGU", "Aguascalientes"], ["BCN", "Baja California"], ["BCS", "Baja California Sur"], ["CAM", "Campeche"],
    ["CHP", "Chiapas"], ["CHH", "Chihuahua"], ["CMX", "Ciudad de México"], ["COA", "Coahuila"], ["COL", "Colima"],
    ["DUR", "Durango"], ["GUA", "Guanajuato"], ["GRO", "Guerrero"], ["HID", "Hidalgo"], ["JAL", "Jalisco"],
    ["MEX", "Estado de México"], ["MIC", "Michoacán"], ["MOR", "Morelos"], ["NAY", "Nayarit"], ["NLE", "Nuevo León"],
    ["OAX", "Oaxaca"], ["PUE", "Puebla"], ["QUE", "Querétaro"], ["ROO", "Quintana Roo"], ["SLP", "San Luis Potosí"],
    ["SIN", "Sinaloa"], ["SON", "Sonora"], ["TAB", "Tabasco"], ["TAM", "Tamaulipas"], ["TLA", "Tlaxcala"],
    ["VER", "Veracruz"], ["YUC", "Yucatán"], ["ZAC", "Zacatecas"],
];
const BR_REGIONS = [
    ["AC", "Acre"], ["AL", "Alagoas"], ["AP", "Amapá"], ["AM", "Amazonas"], ["BA", "Bahia"], ["CE", "Ceará"],
    ["DF", "Distrito Federal"], ["ES", "Espírito Santo"], ["GO", "Goiás"], ["MA", "Maranhão"], ["MT", "Mato Grosso"],
    ["MS", "Mato Grosso do Sul"], ["MG", "Minas Gerais"], ["PA", "Pará"], ["PB", "Paraíba"], ["PR", "Paraná"],
    ["PE", "Pernambuco"], ["PI", "Piauí"], ["RJ", "Rio de Janeiro"], ["RN", "Rio Grande do Norte"],
    ["RS", "Rio Grande do Sul"], ["RO", "Rondônia"], ["RR", "Roraima"], ["SC", "Santa Catarina"], ["SP", "São Paulo"],
    ["SE", "Sergipe"], ["TO", "Tocantins"],
];
const IN_REGIONS = [
    ["AN", "Andaman and Nicobar Islands"], ["AP", "Andhra Pradesh"], ["AR", "Arunachal Pradesh"], ["AS", "Assam"],
    ["BR", "Bihar"], ["CH", "Chandigarh"], ["CG", "Chhattisgarh"], ["DH", "Dadra and Nagar Haveli and Daman and Diu"],
    ["DL", "Delhi"], ["GA", "Goa"], ["GJ", "Gujarat"], ["HR", "Haryana"], ["HP", "Himachal Pradesh"],
    ["JK", "Jammu and Kashmir"], ["JH", "Jharkhand"], ["KA", "Karnataka"], ["KL", "Kerala"], ["LA", "Ladakh"],
    ["LD", "Lakshadweep"], ["MP", "Madhya Pradesh"], ["MH", "Maharashtra"], ["MN", "Manipur"], ["ML", "Meghalaya"],
    ["MZ", "Mizoram"], ["NL", "Nagaland"], ["OD", "Odisha"], ["PY", "Puducherry"], ["PB", "Punjab"], ["RJ", "Rajasthan"],
    ["SK", "Sikkim"], ["TN", "Tamil Nadu"], ["TS", "Telangana"], ["TR", "Tripura"], ["UP", "Uttar Pradesh"],
    ["UK", "Uttarakhand"], ["WB", "West Bengal"],
];
const JP_REGIONS = [
    "Hokkaido", "Aomori", "Iwate", "Miyagi", "Akita", "Yamagata", "Fukushima", "Ibaraki", "Tochigi", "Gunma", "Saitama",
    "Chiba", "Tokyo", "Kanagawa", "Niigata", "Toyama", "Ishikawa", "Fukui", "Yamanashi", "Nagano", "Gifu", "Shizuoka",
    "Aichi", "Mie", "Shiga", "Kyoto", "Osaka", "Hyogo", "Nara", "Wakayama", "Tottori", "Shimane", "Okayama", "Hiroshima",
    "Yamaguchi", "Tokushima", "Kagawa", "Ehime", "Kochi", "Fukuoka", "Saga", "Nagasaki", "Kumamoto", "Oita", "Miyazaki",
    "Kagoshima", "Okinawa",
].map((name, i) => [String(i + 1).padStart(2, "0"), name]);
const IE_REGIONS = [
    ["CW", "Carlow"], ["CN", "Cavan"], ["CE", "Clare"], ["CO", "Cork"], ["DL", "Donegal"], ["D", "Dublin"], ["G", "Galway"],
    ["KY", "Kerry"], ["KE", "Kildare"], ["KK", "Kilkenny"], ["LS", "Laois"], ["LM", "Leitrim"], ["LK", "Limerick"],
    ["LD", "Longford"], ["LH", "Louth"], ["MO", "Mayo"], ["MH", "Meath"], ["MN", "Monaghan"], ["OY", "Offaly"],
    ["RN", "Roscommon"], ["SO", "Sligo"], ["TA", "Tipperary"], ["WD", "Waterford"], ["WH", "Westmeath"], ["WX", "Wexford"],
    ["WW", "Wicklow"],
];
const ZA_REGIONS = [
    ["EC", "Eastern Cape"], ["FS", "Free State"], ["GP", "Gauteng"], ["KZN", "KwaZulu-Natal"], ["LP", "Limpopo"],
    ["MP", "Mpumalanga"], ["NC", "Northern Cape"], ["NW", "North West"], ["WC", "Western Cape"],
];
const AE_REGIONS = [
    ["AZ", "Abu Dhabi"], ["AJ", "Ajman"], ["DU", "Dubai"], ["FU", "Fujairah"], ["RK", "Ras al-Khaimah"], ["SH", "Sharjah"],
    ["UQ", "Umm al-Quwain"],
];
/** Every fixed list by ISO country code, with what that country calls one of its parts (Shopify's checkout labels). */
const REGION_LISTS = {
    CA: { list: CA_REGIONS, one: "province", many: "provinces" },
    US: { list: US_REGIONS, one: "state", many: "states" },
    AU: { list: AU_REGIONS, one: "state", many: "states" },
    NZ: { list: NZ_REGIONS, one: "region", many: "regions" },
    MX: { list: MX_REGIONS, one: "state", many: "states" },
    BR: { list: BR_REGIONS, one: "state", many: "states" },
    IN: { list: IN_REGIONS, one: "state", many: "states" },
    JP: { list: JP_REGIONS, one: "prefecture", many: "prefectures" },
    IE: { list: IE_REGIONS, one: "county", many: "counties" },
    ZA: { list: ZA_REGIONS, one: "province", many: "provinces" },
    AE: { list: AE_REGIONS, one: "emirate", many: "emirates" },
};
/** The ISO codes of every country with a fixed list. */
exports.REGION_LIST_COUNTRIES = Object.keys(REGION_LISTS);
const NAME_TO_CODE = {
    canada: "CA", "united states": "US", usa: "US", australia: "AU", "new zealand": "NZ", mexico: "MX", brazil: "BR",
    india: "IN", japan: "JP", ireland: "IE", "south africa": "ZA", "united arab emirates": "AE",
};
const listKey = (country) => {
    const c = (country || "").trim().toLowerCase();
    return NAME_TO_CODE[c] || (REGION_LISTS[c.toUpperCase()] ? c.toUpperCase() : "");
};
/** [code, name] list for countries with a fixed set of regions, else null (free text). */
function regionsFor(country) {
    return REGION_LISTS[listKey(country)]?.list || null;
}
/** "province" / "provinces and territories" for Canada, "prefecture" for Japan; "region" when the country has no list. */
function regionNoun(country, many = false) {
    const r = REGION_LISTS[listKey(country)];
    return r ? (many ? r.many : r.one) : many ? "regions" : "region";
}
