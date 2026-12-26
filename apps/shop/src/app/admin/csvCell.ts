/**
 * Words someone else typed (a customer's name, note or answer), safe to open in a spreadsheet: a cell starting with
 * = + - or @ would run as a formula, so it gets an apostrophe in front, as the orders and customers downloads do.
 */
export const plainCell = (text: string): string => (/^[=+\-@\t\r]/.test(text) ? `'${text}` : text);
