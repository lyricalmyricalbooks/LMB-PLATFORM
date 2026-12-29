import { afterEach, describe, expect, it } from 'vitest';
import { firstRealEmail, realEmail, shopContactEmail, shopDisplayName } from '../src/lib/shop-contact.js';
import { paintShopName, shopInitials } from '../src/lib/shell-name.js';

afterEach(() => { localStorage.clear(); delete window._fbUserEmail; });

describe('the address replies go to', () => {
  it.each(['', null, 'owner@example.com', 'a@yourpress.example', 'nope', 'a@b.ca, c@d.ca'])('%j is no address', value => {
    expect(realEmail(value)).toBe('');
  });
  it('is the one on the invoices, then the one signed in with', () => {
    expect(shopContactEmail()).toBe('');
    window._fbUserEmail = () => 'ana@mothpress.test';
    expect(shopContactEmail()).toBe('ana@mothpress.test');
    localStorage.setItem('lm-invoice-settings', JSON.stringify({ email: ' hello@mothpress.test ' }));
    expect(shopContactEmail()).toBe('hello@mothpress.test');
    expect(firstRealEmail('owner@example.com', shopContactEmail())).toBe('hello@mothpress.test');
  });
});

describe('the name the shop goes by', () => {
  it('is the one on its invoices, then the one it signed up with, never the app’s own filler', () => {
    expect(shopDisplayName('Shop', {})).toBe('Shop');
    expect(shopDisplayName('Shop', { name: 'Moth Press' })).toBe('Moth Press');
    localStorage.setItem('lm-invoice-settings', JSON.stringify({ name: 'Your Press' }));
    expect(shopDisplayName('Shop', { name: 'Moth Press' })).toBe('Moth Press');
    localStorage.setItem('lm-invoice-settings', JSON.stringify({ name: 'Moth & Ink' }));
    expect(shopDisplayName('Shop', { name: 'Moth Press' })).toBe('Moth & Ink');
  });
});

describe('the frame around every screen', () => {
  it('makes initials from the first and last word', () => {
    expect([shopInitials('Fern & Kiln'), shopInitials('Moth'), shopInitials('The Old Bindery'), shopInitials('&')]).toEqual(['FK', 'M', 'TB', '']);
  });
  it('shows the shop’s own name, and keeps the sync dot', () => {
    document.body.innerHTML = '<div class="pub-brand"><div class="header-mark">Y</div><div class="pub-wordmark">Your Press</div></div><span class="acct-avatar">YP<i class="sync-dot"></i></span>';
    paintShopName();
    expect(document.querySelector('.pub-wordmark').textContent).toBe('Your Press');
    localStorage.setItem('lm-invoice-settings', JSON.stringify({ name: 'Fern & Kiln' }));
    paintShopName();
    expect(document.querySelector('.pub-wordmark').textContent).toBe('Fern & Kiln');
    expect(document.querySelector('.header-mark').textContent).toBe('F');
    expect(document.querySelector('.acct-avatar').textContent).toBe('FK');
    expect(document.querySelector('.sync-dot')).not.toBeNull();
  });
});
