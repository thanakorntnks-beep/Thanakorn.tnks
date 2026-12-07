import { ExpenseTransaction, MasterData } from '../types/expense';
import { ProjectMaster } from '../types/project';
import { INITIAL_MASTER_DATA, INITIAL_TRANSACTIONS } from '../data/mockSummaryData';
import { INITIAL_PROJECTS } from '../data/mockProjects';

const STORAGE_KEY_TRANSACTIONS = 'expense_pro_transactions_v2';
const STORAGE_KEY_MASTER_DATA = 'expense_pro_master_data_v2';
const STORAGE_KEY_PROJECTS = 'expense_pro_projects_v2';
const STORAGE_KEY_CONFIG = 'expense_pro_sheet_config_v2';

export interface SheetConfig {
  webAppUrl: string;
  spreadsheetId: string;
  autoSync: boolean;
  lastSyncedAt: string;
}

export const DEFAULT_SHEET_CONFIG: SheetConfig = {
  webAppUrl: '',
  spreadsheetId: '',
  autoSync: true,
  lastSyncedAt: ''
};

export const GoogleSheetService = {
  getConfig(): SheetConfig {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_CONFIG);
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error('Failed to read sheet config', e);
    }
    return DEFAULT_SHEET_CONFIG;
  },

  saveConfig(config: SheetConfig) {
    try {
      localStorage.setItem(STORAGE_KEY_CONFIG, JSON.stringify(config));
    } catch (e) {
      console.error('Failed to save sheet config', e);
    }
  },

  // Load Transactions (LocalStorage + fallback to mock)
  getTransactions(): ExpenseTransaction[] {
    try {
      const stored = localStorage.getItem(STORAGE_KEY_TRANSACTIONS);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {
      console.error('Failed to read stored transactions', e);
    }
    return INITIAL_TRANSACTIONS;
  },

  saveTransactions(txs: ExpenseTransaction[]) {
    try {
      localStorage.setItem(STORAGE_KEY_TRANSACTIONS, JSON.stringify(txs));
    } catch (e) {
      console.error('Failed to save transactions', e);
    }
  },

  getMasterData(): MasterData {
    try {
      const stored = localStorage.getItem(STORAGE_KEY_MASTER_DATA);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed && parsed.vendors) return parsed;
      }
    } catch (e) {
      console.error('Failed to read stored master data', e);
    }
    return INITIAL_MASTER_DATA;
  },

  saveMasterData(md: MasterData) {
    try {
      localStorage.setItem(STORAGE_KEY_MASTER_DATA, JSON.stringify(md));
    } catch (e) {
      console.error('Failed to save master data', e);
    }
  },

  getProjects(): ProjectMaster[] {
    try {
      const stored = localStorage.getItem(STORAGE_KEY_PROJECTS);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {
      console.error('Failed to read stored projects', e);
    }
    return INITIAL_PROJECTS;
  },

  saveProjects(prjs: ProjectMaster[]) {
    try {
      localStorage.setItem(STORAGE_KEY_PROJECTS, JSON.stringify(prjs));
    } catch (e) {
      console.error('Failed to save projects', e);
    }
  },

  // Parse Raw Sheet Rows (Header row 5, First Data Row 6)
  parseSummaryRows(rows: any[][]): ExpenseTransaction[] {
    if (!rows || rows.length < 6) return [];
    const dataRows = rows.slice(5); // 0-indexed: row 6 is index 5
    const parsed: ExpenseTransaction[] = [];

    dataRows.forEach((r, idx) => {
      if (!r || r.length === 0 || (!r[0] && !r[3])) return;
      const no = r[0] || idx + 1;
      let dateStr = '';
      let dateThaiStr = '';
      if (r[1]) {
        try {
          const d = new Date(r[1]);
          if (!isNaN(d.getTime())) {
            dateStr = d.toISOString().split('T')[0];
            dateThaiStr = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear() + 543}`;
          } else {
            dateStr = String(r[1]);
            dateThaiStr = String(r[1]);
          }
        } catch {
          dateStr = String(r[1]);
          dateThaiStr = String(r[1]);
        }
      }

      const parseNum = (v: any) => {
        if (typeof v === 'number') return v;
        const n = parseFloat(String(v || '0').replace(/[^0-9.-]/g, ''));
        return isNaN(n) ? 0 : n;
      };

      const recordId = r[25] ? String(r[25]) : `EXP-${dateStr.replace(/-/g, '')}-${no}`;

      parsed.push({
        rowNumber: 6 + idx,
        recordId,
        no,
        date: dateStr,
        dateThai: dateThaiStr,
        tin: String(r[2] || ''),
        documentNo: String(r[3] || ''),
        branch: String(r[4] || 'สำนักงานใหญ่'),
        companyName: String(r[5] || ''),
        description: String(r[6] || ''),
        price: parseNum(r[7]),
        vat: parseNum(r[8]),
        pricePlusVat: parseNum(r[9]),
        site: String(r[10] || ''),
        onSiteMaterials: parseNum(r[11]),
        consumables: parseNum(r[12]),
        toolsEquipment: parseNum(r[13]),
        fuelToll: parseNum(r[14]),
        rentalService: parseNum(r[15]),
        entertainment: parseNum(r[16]),
        generalExpenses: parseNum(r[17]),
        laborCost: parseNum(r[18]),
        taxExpense: parseNum(r[19]),
        billType: String(r[20] || 'TAX BILL') as 'TAX BILL' | 'CASH BILL',
        totalAmount: parseNum(r[21]),
        difference: parseNum(r[22]),
        discount: parseNum(r[23]),
        validationStatus: (String(r[24] || 'PASS') as any),
        createdAt: String(r[26] || ''),
        createdBy: String(r[27] || 'Google Sheet'),
        updatedAt: String(r[28] || ''),
        updatedBy: String(r[29] || ''),
        attachmentUrl: String(r[30] || ''),
        recordStatus: String(r[31] || 'ACTIVE') as any,
        projectId: r[32] ? String(r[32]) : undefined
      });
    });

    return parsed;
  },

  // Fetch Live Data from Google Apps Script Web App Endpoint
  async fetchLiveSheetData(customUrl?: string): Promise<{
    success: boolean;
    transactions?: ExpenseTransaction[];
    masterData?: MasterData;
    projects?: ProjectMaster[];
    message?: string;
  }> {
    const config = this.getConfig();
    const url = (customUrl || config.webAppUrl || '').trim();

    if (!url) {
      // If no URL configured, return currently stored live data from localStorage
      return {
        success: true,
        transactions: this.getTransactions(),
        masterData: this.getMasterData(),
        projects: this.getProjects(),
        message: 'ใช้ข้อมูลในเครื่อง (ยังไม่ได้ระบุ Web App URL สำหรับดึงข้อมูลสด)'
      };
    }

    try {
      const endpoint = url.includes('?') ? `${url}&action=getAllData` : `${url}?action=getAllData`;
      const res = await fetch(endpoint, {
        method: 'GET',
        headers: { Accept: 'application/json' }
      });

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}: ${res.statusText}`);
      }

      const json = await res.json();
      if (!json || !json.success) {
        throw new Error(json.message || 'โครงสร้างข้อมูลไม่ถูกต้อง');
      }

      let txs: ExpenseTransaction[] = [];
      if (Array.isArray(json.expenses)) {
        txs = json.expenses;
      } else if (Array.isArray(json.summaryRows)) {
        txs = this.parseSummaryRows(json.summaryRows);
      }

      const md: MasterData = json.masterData || this.getMasterData();
      const prjs: ProjectMaster[] = json.projects || this.getProjects();

      // Save to local storage cache
      if (txs.length > 0) this.saveTransactions(txs);
      if (md.vendors.length > 0) this.saveMasterData(md);
      if (prjs.length > 0) this.saveProjects(prjs);

      const now = new Date().toLocaleString('th-TH');
      this.saveConfig({ ...config, lastSyncedAt: now });

      return {
        success: true,
        transactions: txs.length > 0 ? txs : this.getTransactions(),
        masterData: md,
        projects: prjs,
        message: `เชื่อมต่อและดึงข้อมูลจาก Google Sheet สำเร็จ (${now})`
      };
    } catch (err: any) {
      console.warn('Live fetch failed, falling back to local cached sheet data', err);
      return {
        success: false,
        transactions: this.getTransactions(),
        masterData: this.getMasterData(),
        projects: this.getProjects(),
        message: `ไม่สามารถเชื่อมต่อกับ Google Sheet ได้: ${err.message || 'เครือข่ายขัดข้อง'} (กำลังแสดงข้อมูลแคชล่าสุด)`
      };
    }
  },

  // Send new or updated transaction to live Google Apps Script endpoint if configured
  async syncTransactionToSheet(tx: Partial<ExpenseTransaction>, isUpdate: boolean, recordId?: string): Promise<boolean> {
    const config = this.getConfig();
    if (!config.webAppUrl) return true;

    try {
      const endpoint = config.webAppUrl;
      const action = isUpdate ? 'updateExpense' : 'createExpense';
      await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // text/plain avoids CORS preflight in GAS
        body: JSON.stringify({
          action,
          recordId,
          payload: tx
        })
      });
      return true;
    } catch (e) {
      console.warn('Sync to Google Apps Script failed, saved locally', e);
      return false;
    }
  }
};
