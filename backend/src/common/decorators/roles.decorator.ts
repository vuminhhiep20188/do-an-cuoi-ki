import { SetMetadata } from '@nestjs/common';

export enum Role {
  ADMIN = 'admin',
  MANAGER = 'manager',
  STAFF_SALES = 'staff_sales',
  STAFF_WAREHOUSE = 'staff_warehouse',
  ACCOUNTANT = 'accountant',
  CUSTOMER = 'customer',
}

export const ROLES_KEY = 'roles';
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);
