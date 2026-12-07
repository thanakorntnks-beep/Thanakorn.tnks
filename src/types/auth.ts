export type UserRole = 'ADMIN' | 'ACCOUNTING' | 'STAFF';

export type UserStatus = 'ACTIVE' | 'INACTIVE';

export interface PermissionDefinition {
  code: string;
  label: string;
  category: string;
}

export interface AppUser {
  userId: string;
  username: string;
  fullName: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  overrides: Record<string, boolean>; // Per-user permission overrides
  effectivePermissions: string[];
  createdAt: string;
  lastLogin: string;
}

export interface AuthSession {
  token: string;
  user: {
    userId: string;
    username: string;
    fullName: string;
    email: string;
    role: UserRole;
    permissions: string[];
  };
}

export const PERMISSION_LIST: PermissionDefinition[] = [
  { code: 'VIEW_DASHBOARD', label: 'ดูแดชบอร์ดภาพรวม', category: 'Dashboard' },
  { code: 'CREATE_EXPENSE', label: 'บันทึกค่าใช้จ่ายใหม่', category: 'Expense' },
  { code: 'VIEW_TRANSACTIONS', label: 'ดูรายการธุรกรรมทั้งหมด', category: 'Expense' },
  { code: 'EDIT_EXPENSE', label: 'แก้ไขรายการค่าใช้จ่าย', category: 'Expense' },
  { code: 'DELETE_EXPENSE', label: 'ลบรายการ (Soft Delete)', category: 'Expense' },
  { code: 'EDIT_VAT', label: 'ปรับยอด VAT เอง (Manual VAT)', category: 'Expense' },
  { code: 'VALIDATION_OVERRIDE', label: 'อนุมัติบันทึกยอดไม่ตรงเกณฑ์', category: 'Expense' },
  { code: 'VIEW_PROJECTS', label: 'ดูรายการโครงการและต้นทุน', category: 'Projects' },
  { code: 'CREATE_PROJECT', label: 'สร้างโครงการใหม่', category: 'Projects' },
  { code: 'EDIT_PROJECT', label: 'แก้ไขข้อมูลโครงการและงบประมาณ', category: 'Projects' },
  { code: 'VIEW_PROJECT_COST', label: 'ดูรายละเอียดงบประมาณโครงการ', category: 'Projects' },
  { code: 'VIEW_REPORTS', label: 'ดูและพิมพ์รายงานสรุป', category: 'Reports' },
  { code: 'EXPORT_DATA', label: 'ส่งออกข้อมูล CSV / Excel', category: 'Reports' },
  { code: 'VIEW_DATA_QUALITY', label: 'ตรวจสอบคุณภาพข้อมูลบัญชี', category: 'Audit' },
  { code: 'VIEW_AUDIT_LOG', label: 'ดูประวัติการทำรายการ (Audit Log)', category: 'Audit' },
  { code: 'MANAGE_MASTER_DATA', label: 'จัดการข้อมูลหลัก (DATA Master)', category: 'Settings' },
  { code: 'MANAGE_USERS', label: 'จัดการผู้ใช้งานและสิทธิ์เข้าถึง', category: 'Settings' }
];

export const DEFAULT_ROLE_PERMS: Record<UserRole, string[]> = {
  ADMIN: [
    'VIEW_DASHBOARD', 'CREATE_EXPENSE', 'VIEW_TRANSACTIONS', 'EDIT_EXPENSE',
    'DELETE_EXPENSE', 'EDIT_VAT', 'VALIDATION_OVERRIDE', 'VIEW_PROJECTS',
    'CREATE_PROJECT', 'EDIT_PROJECT', 'VIEW_PROJECT_COST', 'VIEW_REPORTS',
    'EXPORT_DATA', 'VIEW_DATA_QUALITY', 'VIEW_AUDIT_LOG', 'MANAGE_MASTER_DATA',
    'MANAGE_USERS'
  ],
  ACCOUNTING: [
    'VIEW_DASHBOARD', 'CREATE_EXPENSE', 'VIEW_TRANSACTIONS', 'EDIT_EXPENSE',
    'EDIT_VAT', 'VALIDATION_OVERRIDE', 'VIEW_PROJECTS', 'VIEW_PROJECT_COST',
    'VIEW_REPORTS', 'EXPORT_DATA', 'VIEW_DATA_QUALITY', 'VIEW_AUDIT_LOG'
  ],
  STAFF: [
    'CREATE_EXPENSE', 'VIEW_TRANSACTIONS', 'VIEW_PROJECTS'
  ]
};
