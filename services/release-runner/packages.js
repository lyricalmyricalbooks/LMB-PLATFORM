// The package of a version, for the server's own drawing runs (drawing.js): the release's code and its built app, without
// any node_modules (the drawing scripts need only Playwright), kept in the platform's private bucket. Each release makes
// its own after its shops are on it; packages of versions no shop runs any more are taken away.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { BUILT_MARK } from "./builder.js";
import { packageName, packagesBucket } from "./drawing.js";

const LEFT_OUT = ["node_modules", ".git", "./docs", "./apps/stockroom", "./apps/shop/android", "./apps/shop/docs"];

/** The tar command that packs a finished build in `dir` into `file`. */
export const packArgs = (dir, file) => ["-czf", file, "-C", dir, ...LEFT_OUT.map((name) => `--exclude=${name}`), "."];

/**
 * Stores `version`'s package and clears the ones no shop runs. `run(command, args, { cwd })` runs a command and throws
 * when it fails; `list()` names the packages there now. Never fails a release: without its package a shop is drawn by
 * the schedule. Answers true when the package is stored.
 */
export async function keepPackage({ version, dir, workDir, project, run, list, registry, exists = existsSync, print = () => {} }) {
  try {
    if (!exists(join(dir, BUILT_MARK))) throw new Error("the build isn't finished");
    const bucket = packagesBucket(project);
    const file = join(workDir, packageName(version));
    await run("tar", packArgs(dir, file), { cwd: workDir });
    await run("gcloud", ["storage", "cp", file, `gs://${bucket}/${packageName(version)}`, "--quiet"], { cwd: workDir });
    const used = new Set([version, ...(await registry.listShops()).map((row) => row?.release?.version).filter(Boolean)].map(packageName));
    for (const name of await list(bucket)) {
      if (name.endsWith(".tar.gz") && !used.has(name)) await run("gcloud", ["storage", "rm", `gs://${bucket}/${name}`, "--quiet"], { cwd: workDir });
    }
    print(`Kept the package of ${version}, so a changed shop is drawn within minutes.`);
    return true;
  } catch (error) {
    print(`The package of ${version} wasn't kept (${error instanceof Error ? error.message : String(error)}); its shops' pages wait for the schedule.`);
    return false;
  }
}
