export interface CategoryVatDetail {
  gross: number;
  net: number;
  vat: number;
  isVatInclusive: boolean;
}

export interface ExpenseTransaction {
  rowNumber: number;
  recordId: string;
  no: number | string;
  date: string; // YYYY-MM-DD
  dateThai: string; // DD/MM/YYYY
  tin: string;
  documentNo: string;
  branch: string;
  companyName: string;
  description: string;
  price: number; // Net Before VAT
  vat: number; // 7% VAT
  pricePlusVat: number; // Gross Price + VAT
  site: string;
  projectId?: string;
  onSiteMaterials: number; // Stored BEFORE VAT
  consumables: number; // Stored BEFORE VAT
  toolsEquipment: number; // Stored BEFORE VAT
  fuelToll: number; // Stored BEFORE VAT
  rentalService: number; // Stored BEFORE VAT
  entertainment: number; // Stored BEFORE VAT
  generalExpenses: number; // Stored BEFORE VAT
  laborCost: number; // Stored BEFORE VAT
  taxExpense: number; // Stored BEFORE VAT
  billType: 'TAX BILL' | 'CASH BILL';
  totalAmount: number; // Total Amount
  difference: number;
  discount: number; // Stored BEFORE VAT
  validationStatus: 'PASS' | 'NO PASS' | 'EXEMPT';
  createdAt: string;
  createdBy: string;
  updatedAt: string;
  updatedBy: string;
  attachmentUrl: string;
  recordStatus: 'ACTIVE' | 'DELETED';
  // Optional category input state helpers
  categoryVatFlags?: Record<string, boolean>;
  categoryRawInputs?: Record<string, number>;
}

export interface MasterVendor {
  companyName: string;
  taxId: string;
}

export interface MasterBranch {
  branchId?: string;
  branchCode: string;
  branchName: string;
  notes?: string;
}

export interface MasterData {
  vendors: MasterVendor[];
  sites: string[];
  billTypes: string[];
  branches: string[];
  branchList?: MasterBranch[];
}

export interface DataQualityIssue {
  issueType: string;
  no: number | string;
  rowNumber: number;
  date: string;
  documentNo: string;
  company: string;
  amount: number;
  problem: string;
  suggestedAction: string;
  recordId: string;
}
