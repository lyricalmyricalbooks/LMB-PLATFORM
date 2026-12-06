// @vitest-environment jsdom
// Calmer admin, part 1: tiles that are the filters, one notes line and the More menu.
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { FilterTiles, MoreMenu, NotesLine } from './calm';
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const mount = (node: React.ReactNode) => {
  const host = document.createElement('div');
  document.body.replaceChildren(host);
  act(() => { createRoot(host).render(node); });
  return host;
};

it('marks the picked tile and filters on a tap', () => {
  const pick = vi.fn();
  const host = mount(<FilterTiles label="Which reviews" value="pending" onChange={pick}
    tiles={[{ id: 'pending', label: 'Waiting', count: 2, tone: 'apricot' }, { id: 'all', label: 'All', count: 6 }]} />);
  const [waiting, all] = host.querySelectorAll('button');
  expect(waiting.getAttribute('aria-pressed')).toBe('true');
  expect(all.getAttribute('aria-pressed')).toBe('false');
  act(() => { all.click(); });
  expect(pick).toHaveBeenCalledWith('all');
});

it('folds notes into one line and draws nothing with nothing to say', () => {
  expect(mount(<NotesLine notes={['Beta', false, null, '2 are examples']} />).querySelector('p')?.textContent).toBe('Beta · 2 are examples');
  expect(mount(<NotesLine notes={[false, '']} />).innerHTML).toBe('');
});

it('draws no More menu when there is nothing in it', () => {
  expect(mount(<MoreMenu actions={[false, null]} />).innerHTML).toBe('');
  expect(mount(<MoreMenu actions={[{ label: 'Export', onSelect: () => {} }]} />).textContent).toContain('More');
});
