# Admin Commission / Payout — FROZEN

**Status:** Frozen after Phases 0–4 (2026-08-23)

Do **not** modify this module casually while working on other admin or mobile features. Changes require an explicit bugfix, security fix, or approved scope expansion.

**Dependency rule:** Treat this folder as **read-only by default** during other module work. If Settings or another feature needs commission behavior, integrate at the caller boundary — do not edit files here unless the change is an explicitly approved Commission fix.

## Included (complete)

- `GET /commission?view=payouts` list: one row per payee and order, with search, filters and counts (approved change, 2026-12: shared list design)
- `GET /commission/total/amount` summary (independent of list rows)
- `adminCommissionDisplayMapper` — seller / affiliate / referral display rows
- Pay an order (`POST /commission/pay`): previewed first, then sent to the payee's saved payout account, or a link by email when they have none (approved change, 2026-12)
- Payout status mutation (`PUT /commission/updatePayoutStatus/:id`) — Pending ↔ Paid
- Stale-request protection; the list loads again after every change
- `useRequireFullAccess` gate + dashboard Pending preset

## Explicitly out of scope (separate tracks)

- GetPaid / Korapay recipient completion
- Legacy SB `/payout` flow
- Commission rate settings (`/admin/settings/*-commission`)
- Paying many people at once: `src/features/admin/payout-release` (opened with the Release Payouts button here)
- Commission CRUD, Seller Management commission tab
- Email URL verification (external QA; does not block admin mutations)

## Open freeze checklist item

- **Backend JWT / `fullAccess` enforcement on commission APIs** — not verified; mobile gate is UX-only until backend QA completes

## Module location

```
src/features/admin/commission/
```

## Regression tests

```bash
npm test   # utils/adminCommissionList.test.ts
```

## Staging capture tooling (non-runtime)

```
scripts/adminCommissionPhase3Capture.mjs
scripts/captures/          # gitignored
```
