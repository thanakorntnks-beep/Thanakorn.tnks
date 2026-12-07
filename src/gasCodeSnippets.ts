import codeGs from '../gas/Code.gs?raw';
import authServiceGs from '../gas/AuthService.gs?raw';
import projectServiceGs from '../gas/ProjectService.gs?raw';
import expenseServiceGs from '../gas/ExpenseService.gs?raw';
import dashboardServiceGs from '../gas/DashboardService.gs?raw';
import masterDataServiceGs from '../gas/MasterDataService.gs?raw';
import auditServiceGs from '../gas/AuditService.gs?raw';
import utilsGs from '../gas/Utils.gs?raw';
import indexHtml from '../gas/Index.html?raw';
import stylesHtml from '../gas/Styles.html?raw';
import javaScriptHtml from '../gas/JavaScript.html?raw';
import appsscriptJson from '../gas/appsscript.json?raw';

export interface GasFileSnippet {
  name: string;
  type: 'gs' | 'html' | 'json';
  description: string;
  content: string;
}

export const GAS_FILES: GasFileSnippet[] = [
  {
    name: 'Code.gs',
    type: 'gs',
    description: 'Main Controller, doGet(), routing, and System Initialization for blank Google Sheets',
    content: codeGs
  },
  {
    name: 'AuthService.gs',
    type: 'gs',
    description: 'User Authentication, SHA-256 password hashing, Sessions, Role & Individual Permission Overrides, and Delete User',
    content: authServiceGs
  },
  {
    name: 'ProjectService.gs',
    type: 'gs',
    description: 'Project Master, Contract Value, Live Budget Burn Rate & Cost % Status',
    content: projectServiceGs
  },
  {
    name: 'ExpenseService.gs',
    type: 'gs',
    description: 'Expense CRUD, Single Invoice Amount, 3 Price Modes, Manual VAT Override & Project ID in Col AG',
    content: expenseServiceGs
  },
  {
    name: 'DashboardService.gs',
    type: 'gs',
    description: 'Executive KPIs, Project Overview metrics, Performance Table, and Data Quality Auditor',
    content: dashboardServiceGs
  },
  {
    name: 'MasterDataService.gs',
    type: 'gs',
    description: 'Manages DATA master sheet (Col A:B Vendor, C Site, D Bill Type, E Branch; isolates H:K)',
    content: masterDataServiceGs
  },
  {
    name: 'AuditService.gs',
    type: 'gs',
    description: 'AUDIT_LOG service recording LOGIN, LOGOUT, CREATE, UPDATE, DELETE, VAT_OVERRIDE',
    content: auditServiceGs
  },
  {
    name: 'Utils.gs',
    type: 'gs',
    description: 'Safe numeric/date conversions and 0.03 THB tolerance math',
    content: utilsGs
  },
  {
    name: 'Index.html',
    type: 'html',
    description: 'SPA HTML Shell with Login Screen, Project Management, User Management, and Modals',
    content: indexHtml
  },
  {
    name: 'Styles.html',
    type: 'html',
    description: 'Corporate Thai Blue Design System (#1565C0, #0D47A1), Progress Bars, Segmented Controls',
    content: stylesHtml
  },
  {
    name: 'JavaScript.html',
    type: 'html',
    description: 'Client-side reactive controller communicating with google.script.run for Auth, Projects, Single Amount input',
    content: javaScriptHtml
  },
  {
    name: 'appsscript.json',
    type: 'json',
    description: 'Google Apps Script manifest with Asia/Bangkok timezone and V8 runtime',
    content: appsscriptJson
  }
];

