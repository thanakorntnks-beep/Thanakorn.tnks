import { ExpenseTransaction, MasterData } from '../types/expense';

export const INITIAL_MASTER_DATA: MasterData = {
  vendors: [],
  sites: [],
  billTypes: ['TAX BILL', 'CASH BILL'],
  branches: ['สำนักงานใหญ่']
};

export const INITIAL_TRANSACTIONS: ExpenseTransaction[] = [];
