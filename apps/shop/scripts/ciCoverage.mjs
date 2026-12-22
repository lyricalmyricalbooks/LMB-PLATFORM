// A browser check's last step: CI skips the check when a pull request changes none of the files its pages import
// (.github/scripts/affected.mjs). If the pages just loaded a source file that list misses, the list would skip a check
// that matters, so the check fails here and names the file.
import { coverage } from "../../../.github/scripts/affected.mjs";

export function listCovers(name, server) {
  if (!server) return true;
  const missed = coverage(name, server);
  if (missed.length) console.error(`\nCI's list of files for the ${name} checks misses:\n- ${missed.slice(0, 20).join("\n- ")}\nFix importGraph.mjs or BROWSER.${name} in .github/scripts/affected.mjs.`);
  return !missed.length;
}
