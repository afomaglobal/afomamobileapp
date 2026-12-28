import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { accountMenu, GUEST_MENU, type AccountMenuGroup } from './accountMenus';

/** "Sales: Orders, Coupons"; a group that opens: "Products [All Products, Add Product]". */
const outline = (menu: AccountMenuGroup[]) =>
  menu.map(({ title, items }) => {
    const labels = items.map(({ label, children }) =>
      children ? `${label} [${children.map((child) => child.label).join(', ')}]` : label,
    );
    return `${title ?? '-'}: ${labels.join(', ')}`;
  });
const labels = (menu: AccountMenuGroup[]) =>
  menu.flatMap(({ items }) => items).flatMap(({ label, children = [] }) => [label, ...children.map((child) => child.label)]);

const PRODUCTS = 'Products [All Products, Add Product]';
const SERVICES = 'Services [All Services, Add Service, Teams & Settings]';
const MORE = 'More: Notifications, Help & Support, Privacy Policy';
const LEAVE = '-: Log Out, Delete Account';

const buyer = accountMenu({ role: 'user' });
const affiliate = accountMenu({ role: 'affiliate' });
const seller = accountMenu({ role: 'seller', sellerId: 's1', hasWallet: true });
const admin = accountMenu({ role: 'admin', fullAccess: true });

describe('account menus, like the website sidebars', () => {
  it('buyer', () => {
    assert.deepEqual(outline(buyer), [
      'Shopping: My Orders, Wishlist, Following',
      'Account: Account Details, Earnings, Terms & Conditions',
      MORE,
      LEAVE,
    ]);
  });

  it('affiliate', () => {
    assert.deepEqual(outline(affiliate), [
      '-: Dashboard, Earnings',
      'Promote: My Links, My Sellers',
      'Account: My Account, My Orders, Wishlist, Terms & Conditions',
      MORE,
      LEAVE,
    ]);
  });

  it('seller', () => {
    assert.deepEqual(outline(seller), [
      '-: Dashboard',
      'Sales: Product Orders, Service Orders, Offers, Coupons',
      `Catalog: ${PRODUCTS}, ${SERVICES}, Attributes, Reviews`,
      'Money: Earnings, My Wallet, My Plan',
      'Shop Setup: Shipping, Settings',
      'Account: My Account, My Orders, Wishlist, Terms & Conditions',
      'More: Notifications, Privacy Policy',
      LEAVE,
    ]);
  });

  it('admin, who cannot delete their own account', () => {
    assert.deepEqual(outline(admin), [
      '-: Dashboard',
      'Sales: Orders, Commission, Coupons',
      `Catalog: ${PRODUCTS}, ${SERVICES}, Categories [Product Categories, Service Categories], Attributes, Reviews`,
      'People: Sellers, Users',
      'Account: My Account, My Orders, Wishlist, Settings',
      MORE,
      '-: Log Out',
    ]);
  });

  it('Commission and Users are only for admins with full access', () => {
    const limited = labels(accountMenu({ role: 'admin' }));
    assert.ok(!limited.includes('Commission') && !limited.includes('Users'));
  });

  it('no wallet where the app may not show it', () => {
    assert.ok(!labels(accountMenu({ role: 'seller', sellerId: 's1' })).includes('My Wallet'));
  });

  it('a seller without a shop yet gets the buyer menu', () => {
    assert.deepEqual(outline(accountMenu({ role: 'seller' })), outline(buyer));
  });

  it('each label once, and each item either opens something or has children', () => {
    for (const menu of [buyer, affiliate, seller, admin, GUEST_MENU]) {
      assert.equal(new Set(labels(menu)).size, labels(menu).length);
      for (const item of menu.flatMap(({ items }) => items)) {
        assert.notEqual(Boolean(item.to), Boolean(item.children?.length), item.label);
      }
    }
  });

  it('the terms are the person\'s own', () => {
    const audience = (menu: AccountMenuGroup[]) => {
      const to = menu.flatMap(({ items }) => items).find(({ label }) => label === 'Terms & Conditions')?.to;
      return to && 'params' in to ? to.params : undefined;
    };
    assert.deepEqual([buyer, seller, affiliate].map(audience), [
      { audience: 'buyer' },
      { audience: 'seller' },
      { audience: 'affiliate' },
    ]);
  });
});
