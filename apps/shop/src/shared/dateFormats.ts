// One Intl.DateTimeFormat per locale and options, kept for the life of the page. Making one takes about 50 times longer
// than using it, so a list or a sum that made a new one for every order froze a shop with years of records (the Tax
// centre for 9 seconds, 23 December 2026). `new Date().toLocaleDateString(locale, options)` makes a new one each time
// too: use `dateFormat(locale, options).format(date)` anywhere that runs once per row or per order.
const kept = new Map<string, Intl.DateTimeFormat>();

export function dateFormat(locale: string | undefined, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = `${locale ?? ""}|${JSON.stringify(options)}`;
  let format = kept.get(key);
  if (!format) kept.set(key, format = new Intl.DateTimeFormat(locale, options));
  return format;
}
