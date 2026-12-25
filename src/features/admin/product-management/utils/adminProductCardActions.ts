import type { AdminProductDetail, AdminProductListItem } from '../types/adminProductManagement';
import { adminProductDecisions } from './adminProductDecisions';
import { canAdminPreviewProductInApp } from './adminProductPreviewNavigation';
import { canAdminEditProductType } from './adminProductWriteNavigation';
import {
  validateAdminProductDuplicatable,
} from './adminProductDuplicatePayload';
import type { AdminProductCardAction } from '../components/AdminProductCardActionsMenu';

export function buildAdminProductCardActions(product: AdminProductListItem): AdminProductCardAction[] {
  const isActive = product.status === 1;
  const canEdit = canAdminEditProductType(product.productType);
  const canPreview = canAdminPreviewProductInApp(product);
  const canDuplicate = validateAdminProductDuplicatable(product).canDuplicate;

  return [
    ...adminProductDecisions(product),
    { id: 'delete', label: 'Delete', destructive: true },
    isActive
      ? { id: 'disable', label: 'Disable' }
      : { id: 'enable', label: 'Enable' },
    { id: 'view', label: 'View' },
    { id: 'edit', label: 'Edit', disabled: !canEdit },
    { id: 'preview', label: 'Preview', disabled: !canPreview },
    { id: 'changeApprovalStatus', label: 'Change Approval Status' },
    { id: 'duplicate', label: 'Duplicate', disabled: !canDuplicate },
  ];
}

export function buildAdminProductApprovalActions(
  product: AdminProductListItem,
): AdminProductCardAction[] {
  return [
    { id: 'approvalPending', label: 'Pending', disabled: product.productStatus === 'Pending' },
    { id: 'approvalReview', label: 'In Review', disabled: product.productStatus === 'Review' },
    { id: 'approvalApproved', label: 'Approved', disabled: product.productStatus === 'Approved' },
    {
      id: 'approvalDisapproved',
      label: 'Disapproved',
      disabled: product.productStatus === 'Disapproved',
    },
    { id: 'approvalDraft', label: 'Draft', disabled: product.productStatus === 'Draft' },
  ];
}

export function buildAdminProductDetailMenuActions(
  product: AdminProductDetail,
  options: { canEditVariations: boolean },
): AdminProductCardAction[] {
  const canEdit = canAdminEditProductType(product.productType);
  const canDuplicate = validateAdminProductDuplicatable(product).canDuplicate;

  const actions: AdminProductCardAction[] = [
    { id: 'edit', label: 'Edit product', disabled: !canEdit },
  ];

  if (options.canEditVariations) {
    actions.push({ id: 'editVariations', label: 'Edit variations' });
  }

  actions.push(
    { id: 'duplicate', label: 'Duplicate product', disabled: !canDuplicate },
    { id: 'delete', label: 'Delete product', destructive: true },
  );

  return actions;
}
