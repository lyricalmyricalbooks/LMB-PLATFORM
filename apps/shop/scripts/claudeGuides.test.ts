import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// The shop's AGENTS.md is read by every session here, so it stays a short index (CLAUDE.md only loads it); each area's
// notes live in the CLAUDE.md next to its code. New notes go in the area guide or docs/agent-notes/, not in AGENTS.md.
const root = join(__dirname, '..');
const guide = readFileSync(join(root, 'AGENTS.md'), 'utf8');
const index = guide.slice(guide.indexOf('## Where the rest lives'), guide.indexOf('## Commands'));

describe('agent guides', () => {
  it('keeps the root guide under its size budget', () => {
    expect(guide.length, 'Move area notes into that folder\'s CLAUDE.md').toBeLessThan(26_000);
  });
  it('keeps CLAUDE.md a thin file that loads AGENTS.md', () => {
    const wrapper = readFileSync(join(root, 'CLAUDE.md'), 'utf8');
    expect(wrapper).toContain('@AGENTS.md');
    expect(wrapper.length, 'Put rules in AGENTS.md').toBeLessThan(3_000);
  });
  it('keeps every area guide short (feature detail goes in docs/agent-notes/)', () => {
    // An area guide is loaded in full whenever work happens in its folder, so it holds standing rules only.
    for (const [, path] of index.matchAll(/^- \*\*`([^`]+CLAUDE\.md)`\*\*/gm)) {
      expect(readFileSync(join(root, path), 'utf8').length, `${path}: move feature detail to docs/agent-notes/`)
        .toBeLessThan(32_000);
    }
  });
  it('lists only area guides that exist, and every one that does', () => {
    const listed = [...index.matchAll(/^- \*\*`([^`]+CLAUDE\.md)`\*\*/gm)].map(m => m[1]);
    expect(listed.length).toBeGreaterThan(0);
    for (const path of listed) expect(existsSync(join(root, path)), path).toBe(true);
    for (const path of ['functions/CLAUDE.md', 'src/app/admin/CLAUDE.md', 'src/app/admin/studio/CLAUDE.md',
      'src/app/features/site/CLAUDE.md', '.github/CLAUDE.md']) expect(listed).toContain(path);
  });
  it('points at guides that exist from the cross-cutting rules', () => {
    for (const [, path] of index.matchAll(/`((?:\.github|functions|src)\/[^`]*CLAUDE\.md)`/g)) {
      expect(existsSync(join(root, path)), path).toBe(true);
    }
  });
});
