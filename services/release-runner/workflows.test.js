// The update workflows' safeguards (docs/updating.md), read from the workflow files themselves: a merge only ever
// reaches the test shop, real shops only ever get an update a person started, and nothing needs a hand-made tag.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (name) => readFileSync(new URL(`../../.github/workflows/${name}`, import.meta.url), "utf8").replace(/\r\n/g, "\n");
const triggers = (text) => text.slice(text.indexOf("\non:"), text.indexOf("\npermissions:"));

test("a merge sends itself to the test shop alone, under a version that names its commit", () => {
  const text = read("update-test-shop.yml");
  assert.match(triggers(text), /push:\n\s+branches: \[main\]/);
  assert.match(text, /run-shared\.js "1\.2\.\$RUN_NUMBER-g\$\{GITHUB_SHA:0:12\}" --test-shop-only --wait-for-lock/);
  assert.doesNotMatch(text, /SHARED_SHOPS_PROJECT/, "the live shared project is never named here");
  assert.doesNotMatch(text, /git tag/);
  assert.match(text, /fetch-depth: 0/, "the version before can be built to go back");
  assert.match(text, /run-shared\.js "\$back" --test-shop-only --go-back --wait-for-lock/, "going back by hand is the test shops' alone");
  assert.doesNotMatch(text.slice(text.indexOf("        run: |\n          # The release")), /\$\{\{/, "what a person types never becomes part of the script");
});

test("real shops get an update only from a person pressing Run workflow, test shop first", () => {
  const text = read("send-to-shops.yml");
  assert.doesNotMatch(triggers(text), /push:|schedule:|pull_request/);
  assert.match(triggers(text), /workflow_dispatch:/);
  assert.match(text, /run-shared\.js "\$\{version:-current\}" --wait-for-lock/);
  assert.doesNotMatch(text, /--test-shop-only/, "a real-shop release never keeps a version that failed its check");
});

test("the shared-system workflow keeps only its rare jobs, and only by hand", () => {
  const text = read("shared-system.yml");
  assert.doesNotMatch(triggers(text), /push:/);
  assert.doesNotMatch(text, /run-shared\.js/);
});

test("the platform deploy puts the server live again only when a folder its image is built from changed", () => {
  const text = read("deploy.yml");
  const listed = text.match(/for path in ([^;]+); do/)[1].trim().split(/\s+/).sort();
  const ignore = readFileSync(new URL("../../server/.gcloudignore", import.meta.url), "utf8");
  const built = [...ignore.matchAll(/^!\/([\w.-]+?)\/?$/gm)].map((m) => m[1]).sort();
  assert.deepEqual(listed, built, "deploy.yml's list matches what server/.gcloudignore sends to the image");
  assert.match(text, /steps\.already\.outputs\.cache-hit != 'true'/);
  assert.match(text, /github\.event_name == 'push'/, "Run workflow always puts the server live");
});

test("an update asked for in the control room is started by the 15-minute look, which can only press the button", () => {
  const text = read("shop-pages.yml");
  assert.match(text, /continue-on-error: true\n\s+env:\n\s+GH_TOKEN: \$\{\{ github\.token \}\}\n\s+run: node services\/release-runner\/run-send-request\.js/);
  assert.equal((text.match(/github\.token/g) ?? []).length, 1, "no other step holds the token");
  assert.match(text, /permissions:\n\s+contents: read\n\s+id-token: write\n(\s+#.*\n)?\s+actions: write/);
  assert.doesNotMatch(text, /run-shared\.js/, "the look itself never sends an update");
});
