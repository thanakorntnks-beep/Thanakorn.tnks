export type ProjectStatus = 'ACTIVE' | 'ON_HOLD' | 'COMPLETED' | 'CANCELLED';

export interface ProjectMaster {
  projectId: string;
  projectCode: string;
  projectName: string;
  customer: string;
  customerName?: string;
  projectValue: number;
  contractValue: number;
  startDate: string;
  endDate: string;
  projectManager: string;
  projectStatus: ProjectStatus;
  description: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ProjectCostStats extends ProjectMaster {
  actualExpense: number; // Net expense before VAT
  vatExpense: number;
  grossExpense: number;
  remainingValue: number;
  costPercentage: number;
  costStatus: 'NORMAL' | 'WATCH' | 'HIGH' | 'OVER';
  docCount: number;
}
