import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { AdminSellerListItem } from '../types/adminSellerManagement';
import { buildAdminSellerCardActions } from './adminSellerCardActions';
import { listingsFact, sellerFilters, sellerPlace, sellerStatus, shippingFilters, shippingProblem, shopName } from './adminSellerList';

const ada: AdminSellerListItem = { _id: 's1', uuid: '7', firstName: 'Ada', lastName: 'Obi', storeTitle: 'Ada Crafts', email: 'ada@x.test', status: 'Pending', shop_status: 1, listings: { total: 3, live: 0 } };

describe('admin sellers', () => {
  it('counts come from the server, and only sellers to approve ask for attention', () => {
    const filters = sellerFilters({ all: 9, waiting: 2 });
    assert.equal(filters[0].count, 9);
    assert.deepEqual(filters.filter((f) => f.alert).map((f) => [f.label, f.count]), [['To Approve', 2]]);
  });
  it('status, names and listings in plain words', () => {
    const label = (status: string, shop_status: number) => sellerStatus({ ...ada, status, shop_status }).label;
    assert.deepEqual(
      [label('Approved', 1), label('Approved', 0), label('Pending', 1), label('Disapproved', 1)],
      ['Live', 'Shop Off', 'To Approve', 'Not Approved'],
    );
    assert.equal(sellerPlace({ _id: 's1', state: 'Lagos', country: 'Nigeria ' }), 'Lagos, Nigeria');
    assert.equal(shopName({ _id: 's2', firstName: 'Ada' }), 'Ada');
    assert.deepEqual([listingsFact(ada), listingsFact({ _id: 's2' })], ['3 listings, 0 in shop', 'No listings yet']);
  });
  it('shipping needs a way at home and abroad', () => {
    const problem = (domesticShipping?: boolean, internationalShipping?: boolean) =>
      shippingProblem({ ...ada, profileSetup: { domesticShipping, internationalShipping } })?.label;
    assert.deepEqual(
      [problem(true, true), problem(true), problem(false, true), shippingProblem(ada)?.label],
      [undefined, 'No International Shipping', 'No Domestic Shipping', 'Not Set Up'],
    );
    assert.deepEqual(shippingFilters({ all: 5, shippingMissing: 3, shippingReady: 2 }).map((f) => f.count), [5, 3, 2]);
  });
  it('the menu offers only the decisions that change something', () => {
    const ids = (status: string) => buildAdminSellerCardActions({ ...ada, status }).map((action) => action.id);
    assert.deepEqual(ids('Pending'), ['view', 'edit', 'approvalApproved', 'approvalDisapproved', 'delete']);
    assert.ok(!ids('Approved').includes('approvalApproved') && !ids('Disapproved').includes('approvalDisapproved'));
  });
});
