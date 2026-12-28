// The boxes of a form as they were read and as they are now, so Save shows only when something is different (Prices),
// and what was typed survives the page being read again. Plain values in, plain values out.

/** { name: value }, a tick as true or false. */
export const boxesOf = (elements) => Object.fromEntries([...elements].filter((box) => box.name).map((box) => [box.name, box.type === "checkbox" ? box.checked : box.value]));

const same = (a, b) => a === b || (typeof a === "string" && typeof b === "string" && a.trim() !== "" && b.trim() !== "" && Number(a) === Number(b));
/** What is different: { name: value now }. 5 typed over 5.00 isn't. */
export const changedBoxes = (was, now) => Object.fromEntries(Object.entries(now).filter(([name, value]) => !same(was[name], value)));

/** Puts what was typed back after the form is drawn again. A box that is gone is skipped. */
export function typeAgain(form, typed) {
  for (const [name, value] of Object.entries(typed)) {
    const box = form.elements[name];
    if (!box) continue;
    if (box.type === "checkbox") box.checked = value; else box.value = value;
  }
}
