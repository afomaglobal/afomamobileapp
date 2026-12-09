/** Approval workflow values for PUT /products/status/{id}. */
export type AdminProductApprovalStatus =
  | 'Pending'
  | 'Review'
  | 'Approved'
  | 'Disapproved'
  | 'Draft';

export type AdminProductVisibilityStatus = 0 | 1;

/** A reason an admin can pick when disapproving (GET /products/disapproval-reasons). */
export interface AdminProductDisapprovalReason {
  id: string;
  title: string;
  description: string;
}
