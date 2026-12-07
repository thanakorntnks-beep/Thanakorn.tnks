import React, { useState, useMemo } from 'react';
import { Plus, Briefcase, TrendingUp, AlertCircle, CheckCircle, Search, ChevronRight, X, ExternalLink } from 'lucide-react';
import { ProjectMaster, ProjectCostStats, ProjectStatus } from '../types/project';
import { ExpenseTransaction } from '../types/expense';

interface ProjectManagementProps {
  projects: ProjectMaster[];
  transactions: ExpenseTransaction[];
  onCreateProject: (newProject: ProjectMaster) => void;
  onUpdateProject: (updatedProject: ProjectMaster) => void;
  onMapLegacySite: (siteName: string, projectId: string) => void;
  showToast: (msg: string, type: 'success' | 'error' | 'warning' | 'info') => void;
  canCreateProject: boolean;
  canEditProject: boolean;
  canViewCost: boolean;
}

export const ProjectManagement: React.FC<ProjectManagementProps> = ({
  projects,
  transactions,
  onCreateProject,
  onUpdateProject,
  onMapLegacySite,
  showToast,
  canCreateProject,
  canEditProject,
  canViewCost
}) => {
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Form State
  const [formCode, setFormCode] = useState('');
  const [formName, setFormName] = useState('');
  const [formCustomer, setFormCustomer] = useState('');
  const [formValue, setFormValue] = useState<number | ''>('');
  const [formStartDate, setFormStartDate] = useState('');
  const [formEndDate, setFormEndDate] = useState('');
  const [formManager, setFormManager] = useState('');
  const [formStatus, setFormStatus] = useState<ProjectStatus>('ACTIVE');
  const [formDesc, setFormDesc] = useState('');

  // Compute live Project Cost Stats from Summary transactions
  const projectStats = useMemo<ProjectCostStats[]>(() => {
    // Map expenses by project ID or site name
    const costMap: Record<string, { net: number; vat: number; gross: number; docCount: number }> = {};

    transactions.forEach((tx) => {
      if (tx.recordStatus === 'DELETED') return;
      const key = tx.projectId || tx.site;
      if (!costMap[key]) costMap[key] = { net: 0, vat: 0, gross: 0, docCount: 0 };
      costMap[key].net += tx.price;
      costMap[key].vat += tx.vat;
      costMap[key].gross += tx.totalAmount;
      costMap[key].docCount += 1;
    });

    return projects.map((p) => {
      const agg = costMap[p.projectId] || costMap[p.projectName] || { net: 0, vat: 0, gross: 0, docCount: 0 };
      const actual = Math.round((agg.net + Number.EPSILON) * 100) / 100;
      const remaining = Math.round((p.projectValue - actual + Number.EPSILON) * 100) / 100;
      const pct = p.projectValue > 0 ? Math.round(((actual / p.projectValue) * 100 + Number.EPSILON) * 100) / 100 : 0;

      let costStatus: 'NORMAL' | 'WATCH' | 'HIGH' | 'OVER' = 'NORMAL';
      if (pct >= 100) costStatus = 'OVER';
      else if (pct >= 90) costStatus = 'HIGH';
      else if (pct >= 70) costStatus = 'WATCH';

      return {
        ...p,
        actualExpense: actual,
        vatExpense: Math.round(agg.vat * 100) / 100,
        grossExpense: Math.round(agg.gross * 100) / 100,
        remainingValue: remaining,
        costPercentage: pct,
        costStatus,
        docCount: agg.docCount
      };
    });
  }, [projects, transactions]);

  // Overall KPIs
  const overallKpi = useMemo(() => {
    let totalVal = 0;
    let totalCost = 0;
    let activeCount = 0;

    projectStats.forEach((p) => {
      if (p.projectStatus === 'ACTIVE') {
        activeCount++;
        totalVal += p.projectValue;
        totalCost += p.actualExpense;
      }
    });

    return {
      totalProjects: projects.length,
      activeProjects: activeCount,
      totalValue: totalVal,
      totalCost,
      totalRemaining: totalVal - totalCost,
      avgCostPct: totalVal > 0 ? (totalCost / totalVal) * 100 : 0
    };
  }, [projectStats, projects]);

  const filteredProjects = useMemo(() => {
    return projectStats.filter((p) => {
      if (statusFilter && p.projectStatus !== statusFilter) return false;
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        return (
          p.projectCode.toLowerCase().includes(q) ||
          p.projectName.toLowerCase().includes(q) ||
          p.customer.toLowerCase().includes(q) ||
          p.projectManager.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [projectStats, statusFilter, searchQuery]);

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formCode.trim() || !formName.trim() || formValue === '') {
      showToast('กรุณาระบุรหัสโครงการ, ชื่อโครงการ และมูลค่าโครงการ', 'warning');
      return;
    }

    const codeClean = formCode.trim().toUpperCase();
    if (projects.some((p) => p.projectCode === codeClean)) {
      showToast(`มีรหัสโครงการ ${codeClean} อยู่แล้วในระบบ`, 'error');
      return;
    }

    const newPrj: ProjectMaster = {
      projectId: `PRJ-${('0000' + (projects.length + 1)).slice(-5)}`,
      projectCode: codeClean,
      projectName: formName.trim(),
      customer: formCustomer.trim(),
      projectValue: typeof formValue === 'number' ? formValue : 0,
      contractValue: typeof formValue === 'number' ? formValue : 0,
      startDate: formStartDate || new Date().toISOString().split('T')[0],
      endDate: formEndDate,
      projectManager: formManager.trim(),
      projectStatus: formStatus,
      description: formDesc.trim()
    };

    onCreateProject(newPrj);
    setShowCreateModal(false);
    setFormCode('');
    setFormName('');
    setFormCustomer('');
    setFormValue('');
    setFormStartDate('');
    setFormEndDate('');
    setFormManager('');
    setFormDesc('');
    showToast(`สร้างโครงการ ${newPrj.projectCode} สำเร็จ`, 'success');
  };

  const formatCurrency = (val: number) => {
    return '฿' + val.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  const activeProjectDetail = useMemo(() => {
    if (!selectedProjectId) return null;
    return projectStats.find((p) => p.projectId === selectedProjectId) || null;
  }, [selectedProjectId, projectStats]);

  const activeProjectTransactions = useMemo(() => {
    if (!activeProjectDetail) return [];
    return transactions.filter(
      (tx) =>
        tx.recordStatus !== 'DELETED' &&
        (tx.projectId === activeProjectDetail.projectId || tx.site === activeProjectDetail.projectName)
    );
  }, [activeProjectDetail, transactions]);

  const activeProjectCategoryBreakdown = useMemo(() => {
    const cats: Record<string, number> = {
      'วัสดุหน้างาน': 0, 'วัสดุสิ้นเปลือง': 0, 'เครื่องมือ/อุปกรณ์': 0, 'น้ำมัน/ทางด่วน': 0,
      'ค่าเช่า/บริการ': 0, 'เลี้ยงรับรอง': 0, 'เบ็ดเตล็ด': 0, 'ค่าแรง': 0, 'ภาษี': 0
    };
    activeProjectTransactions.forEach((tx) => {
      cats['วัสดุหน้างาน'] += tx.onSiteMaterials;
      cats['วัสดุสิ้นเปลือง'] += tx.consumables;
      cats['เครื่องมือ/อุปกรณ์'] += tx.toolsEquipment;
      cats['น้ำมัน/ทางด่วน'] += tx.fuelToll;
      cats['ค่าเช่า/บริการ'] += tx.rentalService;
      cats['เลี้ยงรับรอง'] += tx.entertainment;
      cats['เบ็ดเตล็ด'] += tx.generalExpenses;
      cats['ค่าแรง'] += tx.laborCost;
      cats['ภาษี'] += tx.taxExpense;
    });

    const total = activeProjectDetail?.actualExpense || 1;
    return Object.entries(cats).map(([name, amount]) => ({
      name,
      amount,
      pct: total > 0 ? (amount / total) * 100 : 0
    }));
  }, [activeProjectTransactions, activeProjectDetail]);

  return (
    <div className="space-y-6">
      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-2xs relative overflow-hidden">
          <div className="absolute top-0 left-0 w-1 h-full bg-[#1565C0]" />
          <div className="text-xs font-semibold text-gray-500">โครงการทั้งหมด (Total Projects)</div>
          <div className="text-2xl font-bold text-[#0D47A1] mt-1.5">{overallKpi.totalProjects} โครงการ</div>
          <div className="text-xs text-gray-500 mt-1">กำลังดำเนินการ {overallKpi.activeProjects} โครงการ</div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-2xs relative overflow-hidden">
          <div className="absolute top-0 left-0 w-1 h-full bg-blue-600" />
          <div className="text-xs font-semibold text-gray-500">มูลค่าโครงการรวม (Project Value)</div>
          <div className="text-2xl font-bold text-gray-900 mt-1.5 tracking-tight">
            {formatCurrency(overallKpi.totalValue)}
          </div>
          <div className="text-xs text-gray-500 mt-1">งบประมาณสัญญาทั้งหมด</div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-2xs relative overflow-hidden">
          <div className="absolute top-0 left-0 w-1 h-full bg-amber-500" />
          <div className="text-xs font-semibold text-gray-500">ค่าใช้จ่ายสะสม (Actual Expense Net)</div>
          <div className="text-2xl font-bold text-[#0D47A1] mt-1.5 tracking-tight">
            {formatCurrency(overallKpi.totalCost)}
          </div>
          <div className="text-xs text-gray-500 mt-1">คิดเป็น {overallKpi.avgCostPct.toFixed(1)}% ของงบรวม</div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-2xs relative overflow-hidden">
          <div className="absolute top-0 left-0 w-1 h-full bg-green-600" />
          <div className="text-xs font-semibold text-gray-500">มูลค่าคงเหลือ (Remaining Value)</div>
          <div className="text-2xl font-bold text-green-700 mt-1.5 tracking-tight">
            {formatCurrency(overallKpi.totalRemaining)}
          </div>
          <div className="text-xs text-gray-500 mt-1">งบคงเหลือเพื่อดำเนินงาน</div>
        </div>
      </div>

      {/* Filter and Actions Bar */}
      <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-2xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 flex-1 min-w-[280px] max-w-lg">
          <div className="relative w-full">
            <Search className="w-4 h-4 absolute left-3.5 top-3 text-gray-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหารหัสโครงการ, ชื่อโครงการ, ลูกค้า หรือผู้จัดการ..."
              className="w-full h-10 pl-10 pr-3 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-[#1565C0]"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-10 px-3 border border-gray-200 rounded-lg text-sm bg-white focus:outline-none focus:border-[#1565C0]"
          >
            <option value="">ทุกสถานะ</option>
            <option value="ACTIVE">ACTIVE</option>
            <option value="ON_HOLD">ON_HOLD</option>
            <option value="COMPLETED">COMPLETED</option>
            <option value="CANCELLED">CANCELLED</option>
          </select>
        </div>

        {canCreateProject && (
          <button
            onClick={() => setShowCreateModal(true)}
            className="flex items-center gap-1.5 px-4 py-2 bg-[#1565C0] hover:bg-[#0D47A1] text-white text-xs font-semibold rounded-lg shadow-xs"
          >
            <Plus className="w-4 h-4" /> สร้างโครงการใหม่
          </button>
        )}
      </div>

      {/* Projects Table */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-2xs overflow-hidden">
        <div className="p-5 border-b border-gray-200 bg-[#F8FAFC] flex justify-between items-center">
          <span className="text-sm font-semibold text-[#0D47A1]">
            รายการโครงการ & ต้นทุนงบประมาณ (Project Cost Control)
          </span>
          <span className="text-xs text-gray-500 font-mono">ทั้งหมด {filteredProjects.length} โครงการ</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#F8FAFC] text-gray-500 font-medium border-b border-gray-200 text-xs">
              <tr>
                <th className="px-5 py-3">รหัสโครงการ</th>
                <th className="px-5 py-3">ชื่อโครงการ</th>
                <th className="px-5 py-3">ลูกค้า / คู่สัญญา</th>
                <th className="px-5 py-3 text-right">มูลค่าโครงการ</th>
                <th className="px-5 py-3 text-right">ต้นทุนสะสม (Net)</th>
                <th className="px-5 py-3 text-right">คงเหลือ</th>
                <th className="px-5 py-3" style={{ width: '180px' }}>การใช้งบ (% Cost)</th>
                <th className="px-5 py-3 text-center">สถานะ</th>
                <th className="px-5 py-3 text-center">จัดการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {filteredProjects.map((p) => {
                // Color bar: 0-69.9% Blue, 70-89.9% Amber, 90-99.9% Orange, >=100% Red
                let barColor = 'bg-[#1565C0]';
                let tagColor = 'bg-blue-50 text-[#1565C0]';
                if (p.costStatus === 'WATCH') {
                  barColor = 'bg-amber-500';
                  tagColor = 'bg-amber-50 text-amber-800';
                } else if (p.costStatus === 'HIGH') {
                  barColor = 'bg-orange-500';
                  tagColor = 'bg-orange-50 text-orange-800';
                } else if (p.costStatus === 'OVER') {
                  barColor = 'bg-red-600';
                  tagColor = 'bg-red-50 text-red-800';
                }

                return (
                  <tr key={p.projectId} className="hover:bg-gray-50 transition-colors">
                    <td className="px-5 py-3.5 font-mono font-bold text-[#1565C0]">{p.projectCode}</td>
                    <td className="px-5 py-3.5">
                      <div className="font-semibold text-gray-900">{p.projectName}</div>
                      <div className="text-[11px] text-gray-500">{p.projectManager}</div>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-gray-700">{p.customer}</td>
                    <td className="px-5 py-3.5 text-right font-mono font-semibold">{formatCurrency(p.projectValue)}</td>
                    <td className="px-5 py-3.5 text-right font-mono text-[#0D47A1] font-bold">
                      {formatCurrency(p.actualExpense)}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono text-gray-600">
                      {formatCurrency(p.remainingValue)}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="space-y-1">
                        <div className="flex justify-between text-[11px] font-semibold">
                          <span className={tagColor}>{p.costPercentage.toFixed(1)}%</span>
                          <span className="text-gray-400">{p.docCount} บิล</span>
                        </div>
                        <div className="w-full bg-gray-100 rounded-full h-2 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${barColor}`}
                            style={{ width: `${Math.min(100, p.costPercentage)}%` }}
                          />
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-center">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-gray-100 text-gray-700">
                        {p.projectStatus}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-center whitespace-nowrap">
                      <button
                        onClick={() => setSelectedProjectId(p.projectId)}
                        className="px-3 py-1 bg-[#EAF3FF] hover:bg-blue-100 text-[#1565C0] font-semibold text-xs rounded-md"
                      >
                        ดูรายละเอียด
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Project Detail Modal */}
      {activeProjectDetail && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            {/* Header */}
            <div className="p-6 border-b border-gray-200 flex justify-between items-center bg-[#F8FAFC]">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold bg-[#1565C0] text-white px-2 py-0.5 rounded">
                    {activeProjectDetail.projectCode}
                  </span>
                  <h3 className="text-lg font-bold text-[#0D47A1]">{activeProjectDetail.projectName}</h3>
                </div>
                <div className="text-xs text-gray-500 mt-1">
                  ลูกค้า: {activeProjectDetail.customer} | PM: {activeProjectDetail.projectManager} | สถานะ: {activeProjectDetail.projectStatus}
                </div>
              </div>
              <button
                onClick={() => setSelectedProjectId(null)}
                className="w-8 h-8 rounded-full hover:bg-gray-200 flex items-center justify-center text-gray-500 font-bold"
              >
                ✕
              </button>
            </div>

            {/* Body */}
            <div className="p-6 space-y-6">
              {/* Detail KPIs */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="p-4 bg-gray-50 rounded-xl border border-gray-200">
                  <span className="text-xs text-gray-500">มูลค่าโครงการ</span>
                  <div className="text-lg font-bold text-gray-900 mt-1 font-mono">
                    {formatCurrency(activeProjectDetail.projectValue)}
                  </div>
                </div>
                <div className="p-4 bg-blue-50 rounded-xl border border-blue-200">
                  <span className="text-xs text-[#1565C0]">ต้นทุนสะสมก่อน VAT</span>
                  <div className="text-lg font-bold text-[#0D47A1] mt-1 font-mono">
                    {formatCurrency(activeProjectDetail.actualExpense)}
                  </div>
                </div>
                <div className="p-4 bg-gray-50 rounded-xl border border-gray-200">
                  <span className="text-xs text-gray-500">ภาษีซื้อ (VAT 7%)</span>
                  <div className="text-lg font-bold text-green-700 mt-1 font-mono">
                    {formatCurrency(activeProjectDetail.vatExpense)}
                  </div>
                </div>
                <div className="p-4 bg-green-50 rounded-xl border border-green-200">
                  <span className="text-xs text-green-800">งบคงเหลือ</span>
                  <div className="text-lg font-bold text-green-800 mt-1 font-mono">
                    {formatCurrency(activeProjectDetail.remainingValue)}
                  </div>
                </div>
              </div>

              {/* Cost Progress Bar Detail */}
              <div className="p-4 bg-white border border-gray-200 rounded-xl space-y-2">
                <div className="flex justify-between text-xs font-semibold">
                  <span>สัดส่วนการใช้งบประมาณเทียบสัญญา (Budget Burn Rate)</span>
                  <span className="text-[#0D47A1] font-bold">{activeProjectDetail.costPercentage.toFixed(2)}%</span>
                </div>
                <div className="w-full bg-gray-100 rounded-full h-3 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      activeProjectDetail.costPercentage >= 100
                        ? 'bg-red-600'
                        : activeProjectDetail.costPercentage >= 90
                        ? 'bg-orange-500'
                        : activeProjectDetail.costPercentage >= 70
                        ? 'bg-amber-500'
                        : 'bg-[#1565C0]'
                    }`}
                    style={{ width: `${Math.min(100, activeProjectDetail.costPercentage)}%` }}
                  />
                </div>
              </div>

              {/* Category Breakdown */}
              <div className="border border-gray-200 rounded-xl p-5 bg-[#F8FAFC]">
                <h4 className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-3">
                  สัดส่วนค่าใช้จ่ายตามหมวดของโครงการนี้
                </h4>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                  {activeProjectCategoryBreakdown.map((cat, idx) => (
                    <div key={idx} className="bg-white p-3 rounded-lg border border-gray-200 text-xs">
                      <div className="text-gray-600 font-medium">{cat.name}</div>
                      <div className="font-bold text-[#0D47A1] mt-1 font-mono">{formatCurrency(cat.amount)}</div>
                      <div className="text-[10px] text-gray-400 mt-0.5">{cat.pct.toFixed(1)}% ของโครงการ</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Transactions List */}
              <div className="border border-gray-200 rounded-xl overflow-hidden">
                <div className="p-4 bg-[#F8FAFC] border-b border-gray-200 flex justify-between items-center">
                  <h4 className="text-xs font-bold text-gray-700 uppercase tracking-wider">
                    เอกสารค่าใช้จ่ายของโครงการนี้ ({activeProjectTransactions.length} รายการ)
                  </h4>
                </div>
                <div className="max-h-60 overflow-y-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-gray-100 text-gray-600">
                      <tr>
                        <th className="p-3">วันที่</th>
                        <th className="p-3">เลขที่เอกสาร</th>
                        <th className="p-3">ผู้ขาย</th>
                        <th className="p-3 text-right">ยอดก่อน VAT</th>
                        <th className="p-3 text-right">ยอดรวม</th>
                        <th className="p-3 text-center">สถานะ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      {activeProjectTransactions.map((tx) => (
                        <tr key={tx.recordId} className="hover:bg-gray-50">
                          <td className="p-3">{tx.dateThai}</td>
                          <td className="p-3 font-semibold">{tx.documentNo}</td>
                          <td className="p-3">{tx.companyName}</td>
                          <td className="p-3 text-right font-mono">{formatCurrency(tx.price)}</td>
                          <td className="p-3 text-right font-mono font-bold text-[#0D47A1]">
                            {formatCurrency(tx.totalAmount)}
                          </td>
                          <td className="p-3 text-center">
                            <span className="px-2 py-0.5 bg-green-100 text-green-800 rounded font-bold text-[10px]">
                              {tx.validationStatus}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-gray-200 flex justify-end gap-2 bg-[#F8FAFC]">
              <button
                onClick={() => setSelectedProjectId(null)}
                className="px-4 py-2 bg-[#1565C0] text-white rounded-lg text-xs font-semibold"
              >
                ปิด
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Project Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-lg w-full p-6 space-y-4">
            <div className="flex justify-between items-center border-b border-gray-100 pb-3">
              <h3 className="text-base font-bold text-[#0D47A1]">สร้างโครงการใหม่ (New Project)</h3>
              <button onClick={() => setShowCreateModal(false)} className="text-gray-400 hover:text-gray-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">รหัสโครงการ *</label>
                  <input
                    type="text"
                    value={formCode}
                    onChange={(e) => setFormCode(e.target.value)}
                    placeholder="เช่น EGAT-WN-02"
                    className="w-full h-10 px-3 border border-gray-200 rounded-lg text-sm font-mono uppercase focus:outline-none focus:border-[#1565C0]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">มูลค่าโครงการ (บาท) *</label>
                  <input
                    type="number"
                    step="0.01"
                    value={formValue}
                    onChange={(e) => setFormValue(e.target.value === '' ? '' : parseFloat(e.target.value))}
                    placeholder="0.00"
                    className="w-full h-10 px-3 border border-gray-200 rounded-lg text-sm font-mono focus:outline-none focus:border-[#1565C0]"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">ชื่อโครงการ *</label>
                <input
                  type="text"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="เช่น โครงการติดตั้งระบบท่อดับเพลิง โรงไฟฟ้าพระนครใต้"
                  className="w-full h-10 px-3 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-[#1565C0]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">ลูกค้า / เจ้าของโครงการ</label>
                <input
                  type="text"
                  value={formCustomer}
                  onChange={(e) => setFormCustomer(e.target.value)}
                  placeholder="เช่น กฟผ. / การไฟฟ้านครหลวง"
                  className="w-full h-10 px-3 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-[#1565C0]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">วันที่เริ่มโครงการ</label>
                  <input
                    type="date"
                    value={formStartDate}
                    onChange={(e) => setFormStartDate(e.target.value)}
                    className="w-full h-10 px-3 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-[#1565C0]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">วันที่สิ้นสุดโครงการ</label>
                  <input
                    type="date"
                    value={formEndDate}
                    onChange={(e) => setFormEndDate(e.target.value)}
                    className="w-full h-10 px-3 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-[#1565C0]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">Project Manager</label>
                  <input
                    type="text"
                    value={formManager}
                    onChange={(e) => setFormManager(e.target.value)}
                    placeholder="ชื่อวิศวกรผู้รับผิดชอบ"
                    className="w-full h-10 px-3 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-[#1565C0]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">สถานะโครงการ</label>
                  <select
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value as ProjectStatus)}
                    className="w-full h-10 px-3 border border-gray-200 rounded-lg text-sm bg-white focus:outline-none focus:border-[#1565C0]"
                  >
                    <option value="ACTIVE">ACTIVE</option>
                    <option value="ON_HOLD">ON_HOLD</option>
                    <option value="COMPLETED">COMPLETED</option>
                    <option value="CANCELLED">CANCELLED</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 border border-gray-200 text-gray-600 rounded-lg text-xs font-medium hover:bg-gray-50"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#1565C0] hover:bg-[#0D47A1] text-white rounded-lg text-xs font-semibold"
                >
                  สร้างโครงการ
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
