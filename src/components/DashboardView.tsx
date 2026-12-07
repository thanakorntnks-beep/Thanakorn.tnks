import React, { useState, useMemo } from 'react';
import { ExpenseTransaction } from '../types/expense';
import { ProjectMaster } from '../types/project';

interface DashboardViewProps {
  transactions: ExpenseTransaction[];
  projects: ProjectMaster[];
  onSelectProject: (projectId: string) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  transactions,
  projects,
  onSelectProject
}) => {
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const [billTypeFilter, setBillTypeFilter] = useState<string>('');
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');

  const activeTransactions = useMemo(() => {
    return transactions.filter((t) => t.recordStatus !== 'DELETED');
  }, [transactions]);

  const filteredTransactions = useMemo(() => {
    return activeTransactions.filter((t) => {
      if (selectedProjectId && t.projectId !== selectedProjectId && t.site !== selectedProjectId) return false;
      if (billTypeFilter && t.billType !== billTypeFilter) return false;
      if (dateFrom && t.date < dateFrom) return false;
      if (dateTo && t.date > dateTo) return false;
      return true;
    });
  }, [activeTransactions, selectedProjectId, billTypeFilter, dateFrom, dateTo]);

  // Financial KPIs
  const kpis = useMemo(() => {
    let gross = 0;
    let net = 0;
    let vat = 0;
    let taxBillCount = 0;
    let cashBillCount = 0;
    const vendorSet = new Set<string>();

    filteredTransactions.forEach((t) => {
      gross += t.totalAmount;
      net += t.price;
      vat += t.vat;
      if (t.billType === 'TAX BILL') taxBillCount++;
      else cashBillCount++;
      if (t.companyName) vendorSet.add(t.companyName);
    });

    const docCount = filteredTransactions.length;
    const avgPerDoc = docCount > 0 ? gross / docCount : 0;

    return {
      gross,
      net,
      vat,
      docCount,
      avgPerDoc,
      taxBillCount,
      cashBillCount,
      uniqueVendors: vendorSet.size
    };
  }, [filteredTransactions]);

  // Project Overview Metrics
  const projectOverview = useMemo(() => {
    let totalVal = 0;
    let totalActualNet = 0;
    let activeCount = 0;

    // Map net costs by project
    const pCostMap: Record<string, number> = {};
    activeTransactions.forEach((tx) => {
      const k = tx.projectId || tx.site;
      pCostMap[k] = (pCostMap[k] || 0) + tx.price;
    });

    const performanceList = projects.map((p) => {
      const actualNet = pCostMap[p.projectId] || pCostMap[p.projectName] || 0;
      const remaining = p.projectValue - actualNet;
      const costPct = p.projectValue > 0 ? (actualNet / p.projectValue) * 100 : 0;

      if (p.projectStatus === 'ACTIVE') {
        activeCount++;
        totalVal += p.projectValue;
        totalActualNet += actualNet;
      }

      return {
        ...p,
        actualNet,
        remaining,
        costPct
      };
    });

    return {
      totalVal,
      totalActualNet,
      remainingBudget: totalVal - totalActualNet,
      avgCostPct: totalVal > 0 ? (totalActualNet / totalVal) * 100 : 0,
      activeCount,
      performanceList
    };
  }, [projects, activeTransactions]);

  // Category Breakdown
  const categoryBreakdown = useMemo(() => {
    const cats: Record<string, number> = {
      'วัสดุหน้างาน': 0, 'วัสดุสิ้นเปลือง': 0, 'เครื่องมือ/อุปกรณ์': 0, 'น้ำมัน/ทางด่วน': 0,
      'ค่าเช่า/บริการ': 0, 'เลี้ยงรับรอง': 0, 'เบ็ดเตล็ด': 0, 'ค่าแรง': 0, 'ภาษี': 0
    };
    filteredTransactions.forEach((t) => {
      cats['วัสดุหน้างาน'] += t.onSiteMaterials;
      cats['วัสดุสิ้นเปลือง'] += t.consumables;
      cats['เครื่องมือ/อุปกรณ์'] += t.toolsEquipment;
      cats['น้ำมัน/ทางด่วน'] += t.fuelToll;
      cats['ค่าเช่า/บริการ'] += t.rentalService;
      cats['เลี้ยงรับรอง'] += t.entertainment;
      cats['เบ็ดเตล็ด'] += t.generalExpenses;
      cats['ค่าแรง'] += t.laborCost;
      cats['ภาษี'] += t.taxExpense;
    });
    return Object.entries(cats).map(([name, amount]) => ({ name, amount }));
  }, [filteredTransactions]);

  // Top Vendors
  const topVendors = useMemo(() => {
    const vMap: Record<string, number> = {};
    filteredTransactions.forEach((t) => {
      const v = t.companyName || 'ไม่ระบุ';
      vMap[v] = (vMap[v] || 0) + t.totalAmount;
    });
    return Object.entries(vMap)
      .map(([vendor, amount]) => ({ vendor, amount }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 5);
  }, [filteredTransactions]);

  const formatCurrency = (val: number) => {
    return '฿' + val.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  return (
    <div className="space-y-6">
      {/* Global Filter Bar */}
      <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-2xs flex flex-wrap items-center gap-4">
        <div className="flex items-center gap-2 text-xs font-semibold text-gray-700">
          <span>โครงการ:</span>
          <select
            value={selectedProjectId}
            onChange={(e) => setSelectedProjectId(e.target.value)}
            className="border border-gray-200 rounded-lg px-3 py-1.5 text-xs bg-white focus:outline-none focus:border-[#1565C0] font-medium"
          >
            <option value="">ทุกโครงการ (All Projects)</option>
            {projects.map((p) => (
              <option key={p.projectId} value={p.projectId}>
                {p.projectCode} — {p.projectName}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2 text-xs font-semibold text-gray-700">
          <span>ประเภทบิล:</span>
          <select
            value={billTypeFilter}
            onChange={(e) => setBillTypeFilter(e.target.value)}
            className="border border-gray-200 rounded-lg px-3 py-1.5 text-xs bg-white focus:outline-none focus:border-[#1565C0]"
          >
            <option value="">ทุกประเภท</option>
            <option value="TAX BILL">TAX BILL</option>
            <option value="CASH BILL">CASH BILL</option>
          </select>
        </div>

        <div className="flex items-center gap-2 text-xs font-semibold text-gray-700">
          <span>ตั้งแต่วันที่:</span>
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="border border-gray-200 rounded-lg px-2.5 py-1 text-xs"
          />
          <span>ถึง</span>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="border border-gray-200 rounded-lg px-2.5 py-1 text-xs"
          />
        </div>

        <button
          onClick={() => {
            setSelectedProjectId('');
            setBillTypeFilter('');
            setDateFrom('');
            setDateTo('');
          }}
          className="ml-auto text-xs text-[#1565C0] hover:underline font-semibold"
        >
          ล้างตัวกรองทั้งหมด
        </button>
      </div>

      {/* Main Expense KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-2xs relative overflow-hidden">
          <div className="absolute top-0 left-0 w-1 h-full bg-[#1565C0]" />
          <div className="text-xs font-medium text-gray-500">ยอดรวมค่าใช้จ่าย (รวม VAT)</div>
          <div className="text-2xl font-bold text-[#0D47A1] mt-1.5 tracking-tight font-mono">
            {formatCurrency(kpis.gross)}
          </div>
          <div className="text-xs text-gray-500 mt-1">{kpis.docCount} รายการเอกสาร</div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-2xs relative overflow-hidden">
          <div className="absolute top-0 left-0 w-1 h-full bg-[#1976D2]" />
          <div className="text-xs font-medium text-gray-500">ยอดค่าใช้จ่ายก่อน VAT (Net)</div>
          <div className="text-2xl font-bold text-[#1565C0] mt-1.5 tracking-tight font-mono">
            {formatCurrency(kpis.net)}
          </div>
          <div className="text-xs text-gray-500 mt-1">ฐานปันส่วนตามหมวดงาน</div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-2xs relative overflow-hidden">
          <div className="absolute top-0 left-0 w-1 h-full bg-green-600" />
          <div className="text-xs font-medium text-gray-500">ภาษีซื้อ (VAT 7%)</div>
          <div className="text-2xl font-bold text-green-700 mt-1.5 tracking-tight font-mono">
            {formatCurrency(kpis.vat)}
          </div>
          <div className="text-xs text-gray-500 mt-1">
            TAX BILL {kpis.taxBillCount} ใบ | CASH {kpis.cashBillCount} ใบ
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-2xs relative overflow-hidden">
          <div className="absolute top-0 left-0 w-1 h-full bg-amber-500" />
          <div className="text-xs font-medium text-gray-500">เฉลี่ยต่อเอกสาร</div>
          <div className="text-2xl font-bold text-gray-800 mt-1.5 tracking-tight font-mono">
            {formatCurrency(kpis.avgPerDoc)}
          </div>
          <div className="text-xs text-gray-500 mt-1">{kpis.uniqueVendors} บริษัทคู่ค้า</div>
        </div>
      </div>

      {/* Project Overview Metrics (If viewing all projects) */}
      {!selectedProjectId && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-2xs p-5 space-y-4">
          <div className="flex justify-between items-center border-b border-gray-100 pb-3">
            <div>
              <h3 className="text-sm font-bold text-[#0D47A1]">
                ภาพรวมงบประมาณโครงการ (Project Portfolio Overview)
              </h3>
              <p className="text-[11px] text-gray-500">เปรียบเทียบมูลค่าสัญญาโครงการกับต้นทุนจริงก่อน VAT</p>
            </div>
            <div className="flex gap-4 text-xs font-mono font-semibold">
              <span className="text-gray-500">สัญญา: {formatCurrency(projectOverview.totalVal)}</span>
              <span className="text-[#1565C0]">ใช้ไป: {formatCurrency(projectOverview.totalActualNet)}</span>
              <span className="text-green-700">คงเหลือ: {formatCurrency(projectOverview.remainingBudget)}</span>
            </div>
          </div>

          {/* Project Performance Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#F8FAFC] text-gray-600 font-semibold border-b border-gray-200">
                <tr>
                  <th className="p-3">รหัส</th>
                  <th className="p-3">ชื่อโครงการ</th>
                  <th className="p-3 text-right">มูลค่าโครงการ</th>
                  <th className="p-3 text-right">ต้นทุนสะสม (Net)</th>
                  <th className="p-3 text-right">คงเหลือ</th>
                  <th className="p-3" style={{ width: '160px' }}>สัดส่วนการใช้งบ</th>
                  <th className="p-3 text-center">การจัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {projectOverview.performanceList.map((prj) => (
                  <tr key={prj.projectId} className="hover:bg-gray-50">
                    <td className="p-3 font-mono font-bold text-[#1565C0]">{prj.projectCode}</td>
                    <td className="p-3 font-medium text-gray-800">{prj.projectName}</td>
                    <td className="p-3 text-right font-mono">{formatCurrency(prj.projectValue)}</td>
                    <td className="p-3 text-right font-mono font-bold text-[#0D47A1]">{formatCurrency(prj.actualNet)}</td>
                    <td className="p-3 text-right font-mono text-gray-600">{formatCurrency(prj.remaining)}</td>
                    <td className="p-3">
                      <div className="space-y-1">
                        <div className="flex justify-between text-[10px] font-semibold">
                          <span>{prj.costPct.toFixed(1)}%</span>
                        </div>
                        <div className="w-full bg-gray-100 rounded-full h-2 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              prj.costPct >= 100 ? 'bg-red-600' : prj.costPct >= 90 ? 'bg-orange-500' : prj.costPct >= 70 ? 'bg-amber-500' : 'bg-[#1565C0]'
                            }`}
                            style={{ width: `${Math.min(100, prj.costPct)}%` }}
                          />
                        </div>
                      </div>
                    </td>
                    <td className="p-3 text-center">
                      <button
                        onClick={() => onSelectProject(prj.projectId)}
                        className="text-[11px] text-[#1565C0] font-semibold hover:underline"
                      >
                        ดูโครงการ »
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Category Breakdown */}
        <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-2xs">
          <h3 className="text-sm font-semibold text-[#0D47A1] mb-4">
            สัดส่วนตามหมวดค่าใช้จ่าย (Expense Categories)
          </h3>
          <div className="space-y-3">
            {categoryBreakdown
              .filter((c) => c.amount > 0)
              .map((c, idx) => {
                const pct = kpis.net > 0 ? (c.amount / kpis.net) * 100 : 0;
                return (
                  <div key={idx} className="space-y-1">
                    <div className="flex justify-between text-xs font-medium">
                      <span className="text-gray-700">{c.name}</span>
                      <span className="text-gray-900 font-semibold font-mono">{formatCurrency(c.amount)} ({pct.toFixed(1)}%)</span>
                    </div>
                    <div className="w-full bg-gray-100 rounded-full h-2 overflow-hidden">
                      <div className="bg-[#42A5F5] h-full rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
          </div>
        </div>

        {/* Top Vendors */}
        <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-2xs">
          <h3 className="text-sm font-semibold text-[#0D47A1] mb-4">
            ผู้ขาย / ร้านค้าที่มียอดสั่งซื้อสูงสุด (Top Vendors)
          </h3>
          <div className="space-y-3">
            {topVendors.map((v, idx) => {
              const pct = kpis.gross > 0 ? (v.amount / kpis.gross) * 100 : 0;
              return (
                <div key={idx} className="p-3 bg-gray-50 rounded-lg flex items-center justify-between text-xs">
                  <div>
                    <span className="font-semibold text-gray-900">{v.vendor}</span>
                    <span className="text-gray-400 block text-[11px] font-mono mt-0.5">{pct.toFixed(1)}% ของยอดรวม</span>
                  </div>
                  <strong className="text-[#0D47A1] font-mono">{formatCurrency(v.amount)}</strong>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
