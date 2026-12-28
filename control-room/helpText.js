// How a help page you write is read (helpPages.js on the server, ui/helpPagesPage.js for the look of it). No imports, so both can load it.

/** The words as Help draws them: paragraphs, then the lines that start with a number as steps. */
export function partsOf(value) {
  const answer = [];
  const steps = [];
  for (const block of String(value ?? "").replace(/\r\n?/g, "\n").split(/\n\s*\n/)) {
    const words = [];
    for (const one of block.split("\n").map((l) => l.trim()).filter(Boolean)) {
      const step = /^\d{1,2}[.)]\s+(.+)$/.exec(one);
      if (step) steps.push(step[1]);
      else words.push(one);
    }
    if (words.length) answer.push(words.join(" "));
  }
  return { answer, ...(steps.length ? { steps } : {}) };
}
