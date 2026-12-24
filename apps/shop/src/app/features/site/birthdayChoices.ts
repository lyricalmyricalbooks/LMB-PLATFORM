// The day-and-month birthday picker's choices (booking a time, and the customer's account). Never a year.

/** The page's language ("fr-CA", "en"), or undefined to use the browser's. */
const pageLanguage = (): string | undefined => {
  const lang = typeof document === "undefined" ? "" : document.documentElement.lang || "";
  return /^[a-z]{2}(-[A-Za-z]{2})?$/.test(lang) ? lang : undefined;
};

/** The month names in the page's language, January first. */
export const monthNames = (): string[] => {
  const fmt = new Intl.DateTimeFormat(pageLanguage(), { month: "long", timeZone: "UTC" });
  return Array.from({ length: 12 }, (_, i) => fmt.format(Date.UTC(2024, i, 1)));
};

/** Days to offer for a birthday month ("02" has 29: no year is asked); 31 before a month is picked. */
export const daysInMonth = (month: string): number => [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][Number(month) - 1] || 31;

/** "01", "02"… for a list of `n`. */
export const twoDigits = (n: number): string => String(n).padStart(2, "0");
