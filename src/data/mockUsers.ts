import { AppUser, DEFAULT_ROLE_PERMS } from '../types/auth';

export const INITIAL_USERS: AppUser[] = [
  {
    userId: 'USR-00001',
    username: 'admin',
    fullName: 'ธนากร สุขสวัสดิ์ (System Admin)',
    email: 'thanakorn.tnks@gmail.com',
    role: 'ADMIN',
    status: 'ACTIVE',
    overrides: {},
    effectivePermissions: DEFAULT_ROLE_PERMS.ADMIN,
    createdAt: '01/01/2026 08:00:00',
    lastLogin: '30/09/2026 14:20:15'
  },
  {
    userId: 'USR-00002',
    username: 'accounting',
    fullName: 'นริศรา บัญชีการเงิน (Accounting Lead)',
    email: 'accounting@company.co.th',
    role: 'ACCOUNTING',
    status: 'ACTIVE',
    overrides: {},
    effectivePermissions: DEFAULT_ROLE_PERMS.ACCOUNTING,
    createdAt: '15/01/2026 09:30:00',
    lastLogin: '29/09/2026 16:45:00'
  },
  {
    userId: 'USR-00003',
    username: 'staff',
    fullName: 'สมชาย ช่างสนาม (Site Engineer)',
    email: 'staff@company.co.th',
    role: 'STAFF',
    status: 'ACTIVE',
    overrides: {
      VIEW_DASHBOARD: true // Example per-user override granted to staff
    },
    effectivePermissions: [...DEFAULT_ROLE_PERMS.STAFF, 'VIEW_DASHBOARD'],
    createdAt: '01/02/2026 10:00:00',
    lastLogin: '28/09/2026 11:10:00'
  }
];
