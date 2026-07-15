export interface UserPermissions {
  canDelete: boolean;
  canViewProfit: boolean;
  canViewPurchaseCost: boolean;
  canChangeGST: boolean;
  canManageUsers: boolean;
  canViewAuditLog: boolean;
}

const PERMISSIONS: Record<string, UserPermissions> = {
  admin: { canDelete: true, canViewProfit: true, canViewPurchaseCost: true, canChangeGST: true, canManageUsers: true, canViewAuditLog: true },
  sales: { canDelete: false, canViewProfit: false, canViewPurchaseCost: false, canChangeGST: false, canManageUsers: false, canViewAuditLog: false },
  purchase: { canDelete: false, canViewProfit: false, canViewPurchaseCost: true, canChangeGST: false, canManageUsers: false, canViewAuditLog: false },
  director: { canDelete: true, canViewProfit: true, canViewPurchaseCost: true, canChangeGST: true, canManageUsers: false, canViewAuditLog: true },
};

export function getUserPermissions(role: string): UserPermissions {
  return PERMISSIONS[role] || PERMISSIONS.sales;
}
