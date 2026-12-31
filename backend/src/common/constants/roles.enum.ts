/**
 * Canonical 9 platform roles defined in BRD §3.1.
 * Supplier access is limited to routes explicitly authorized for that role.
 */
export enum RoleCode {
  SUPER_ADMIN = 'super_admin',
  ADMIN = 'admin',
  SALES_MANAGER = 'sales_manager',
  MERCHANDISER = 'merchandiser',
  PROCUREMENT_MANAGER = 'procurement_manager',
  QC_STAFF = 'qc_staff',
  LOGISTICS_STAFF = 'logistics_staff',
  BUYER = 'buyer',
  SUPPLIER = 'supplier',
}

export const INTERNAL_ROLES: RoleCode[] = [
  RoleCode.SUPER_ADMIN,
  RoleCode.ADMIN,
  RoleCode.SALES_MANAGER,
  RoleCode.MERCHANDISER,
  RoleCode.PROCUREMENT_MANAGER,
  RoleCode.QC_STAFF,
  RoleCode.LOGISTICS_STAFF,
];
