// The platform's own runs as GitHub would list them, for the walkthrough's Updates page (control-room/platformRuns.js):
// every one worked, the newest an hour ago. Made up; nothing is read from or started on GitHub.
const RUNS = {
  "deploy.yml": [[1, "worked", "Merge pull request #1766: speed up the test shops’ update"], [5, "worked", "Merge pull request #1767: look at the price again when shipping changes"]],
  "update-test-shop.yml": [[1, "worked", "Merge pull request #1766: speed up the test shops’ update"]],
  "test-shop.yml": [[120, "stopped", "Make the test shop"], [300, "worked", "Make the test shop"]],
};
export const pretendGithub = (now) => ({
  canStart: false, keyRanOut: false,
  start: async () => {},
  latest: async (workflow) => (RUNS[workflow] ?? []).map(([hours, state, title], i) => {
    const at = new Date(now().getTime() - hours * 3_600_000);
    return { id: i + 1, number: 100 - i, title, url: "https://github.com/", startedAt: at.toISOString(), finishedAt: new Date(at.getTime() + 6 * 60_000).toISOString(), state };
  }),
});
