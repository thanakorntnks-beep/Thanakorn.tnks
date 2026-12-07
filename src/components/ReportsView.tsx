import React, { useState, useMemo } from 'react';
import {
  FileBarChart2,
  Printer,
  Download,
  Calendar,
  Briefcase,
  Receipt,
  Building,
  TrendingUp,
  Percent,
  Layers,
  ChevronDown
} from 'lucide-react';
import { ExpenseTransaction, MasterData } from '../types/expense';
import { ProjectMaster } from '../types/project';

interface ReportsViewProps {
  transactions: ExpenseTransaction[];
  projects: ProjectMaster[];
  masterData: MasterData;
  showToast: (msg: string, type: 'success' | 'error' | 'warning' | 'info') => void;
}

type ReportType = 'project' | 'category' | 'tax-invoice' | 'monthly';

export const ReportsView: React.FC<ReportsViewProps> = ({
  transactions,
  projects,
  masterData,
  showToast
}) => {
  const [reportType, setReportType] = useState<ReportType>('project');
  const [selectedProjectId, setSelectedProjectId] = useState<string>('ALL');
  const [selectedBillType, setSelectedBillType] = useState<string>('ALL');
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');

  // Filtered transactions for reports
  const filteredTxs = useMemo(() => {
    return transactions.filter((tx) => {
      if (tx.recordStatus === 'DELETED') return false;
      if (selectedProjectId !== 'ALL') {
        const matchPrj = tx.projectId === selectedProjectId || tx.site === selectedProjectId;
        if (!matchPrj) return false;
      }
      if (selectedBillType !== 'ALL' && tx.billType !== selectedBillType) return false;
      if (dateFrom && tx.date < dateFrom) return false;
      if (dateTo && tx.date > dateTo) return false;
      return true;
    });
  }, [transactions, selectedProjectId, selectedBillType, dateFrom, dateTo]);

  // Overall KPIs
  const kpis = useMemo(() => {
    let totalNet = 0;
    let totalVat = 0;
    let totalGross = 0;
    let taxBillCount = 0;
    let cashBillCount = 0;

    filteredTxs.forEach((tx) => {
      totalNet += tx.price;
      totalVat += tx.vat;
      totalGross += tx.totalAmount || tx.pricePlusVat;
      if (tx.billType === 'TAX BILL') taxBillCount++;
      else cashBillCount++;
    });

    return {
      totalNet,
      totalVat,
      totalGross,
      taxBillCount,
      cashBillCount,
      totalDocs: filteredTxs.length
    };
  }, [filteredTxs]);

  const formatCurrency = (val: number) => {
    return '฿' + val.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  // 1. Project Cost Report Data
  const projectReportData = useMemo(() => {
    return projects.map((prj) => {
      const prjTxs = filteredTxs.filter(
        (t) => t.projectId === prj.projectId || t.site === prj.projectName
      );
      const actualNet = prjTxs.reduce((sum, t) => sum + t.price, 0);
      const actualGross = prjTxs.reduce((sum, t) => sum + (t.totalAmount || t.pricePlusVat), 0);
      const remaining = prj.projectValue - actualNet;
      const pct = prj.projectValue > 0 ? (actualNet / prj.projectValue) * 100 : 0;
      return {
        ...prj,
        docCount: prjTxs.length,
        actualNet,
        actualGross,
        remaining,
        pct
      };
    });
  }, [projects, filteredTxs]);

  // 2. Category Report Data
  const categoryReportData = useMemo(() => {
    const cats = [
      { name: 'วัสดุหน้างาน (On-site Materials)', key: 'onSiteMaterials' as const },
      { name: 'วัสดุสิ้นเปลือง (Consumables)', key: 'consumables' as const },
      { name: 'เครื่องมือ / อุปกรณ์ (Tools & Equip)', key: 'toolsEquipment' as const },
      { name: 'น้ำมัน / ทางด่วน (Fuel & Toll)', key: 'fuelToll' as const },
      { name: 'ค่าเช่า / บริการ (Rental & Service)', key: 'rentalService' as const },
      { name: 'เลี้ยงรับรอง (Entertainment)', key: 'entertainment' as const },
      { name: 'เบ็ดเตล็ด (General Expenses)', key: 'generalExpenses' as const },
      { name: 'ค่าแรง (Labor Cost / Wages)', key: 'laborCost' as const },
      { name: 'ภาษี (TAX PP20, P53, 3)', key: 'taxExpense' as const },
      { name: 'ส่วนลด (Discount) [หักลบ]', key: 'discount' as const, isDiscount: true }
    ];

    const totalNet = Math.max(1, kpis.totalNet);

    return cats.map((c) => {
      const totalAmount = filteredTxs.reduce((sum, tx) => sum + (tx[c.key] || 0), 0);
      const count = filteredTxs.filter((tx) => (tx[c.key] || 0) > 0).length;
      const pct = (totalAmount / totalNet) * 100;
      return {
        name: c.name,
        totalAmount,
        count,
        pct: c.isDiscount ? -pct : pct,
        isDiscount: c.isDiscount
      };
    });
  }, [filteredTxs, kpis.totalNet]);

  // 3. Monthly Trend Data
  const monthlyReportData = useMemo(() => {
    const map: Record<string, { month: string; net: number; vat: number; gross: number; count: number }> = {};
    filteredTxs.forEach((tx) => {
      const monthKey = tx.date ? tx.date.substring(0, 7) : 'ไม่ระบุ';
      if (!map[monthKey]) {
        map[monthKey] = { month: monthKey, net: 0, vat: 0, gross: 0, count: 0 };
      }
      map[monthKey].net += tx.price;
      map[monthKey].vat += tx.vat;
      map[monthKey].gross += tx.totalAmount || tx.pricePlusVat;
      map[monthKey].count += 1;
    });

    return Object.values(map).sort((a, b) => a.month.localeCompare(b.month));
  }, [filteredTxs]);

  // Export to CSV
  const handleExportCsv = () => {
    let csvContent = 'data:text/csv;charset=utf-8,';
    if (reportType === 'project') {
      csvContent += 'รหัสโครงการ,ชื่อโครงการ,มูลค่าสัญญา (บาท),เบิกใช้ก่อน VAT (บาท),งบคงเหลือ (บาท),การใช้งบ (%)\n';
      projectReportData.forEach((p) => {
        csvContent += `"${p.projectCode}","${p.projectName}",${p.projectValue},${p.actualNet},${p.remaining},${p.pct.toFixed(2)}%\n`;
      });
    } else if (reportType === 'category') {
      csvContent += 'หมวดค่าใช้จ่าย,จำนวนบิล,ยอดรวมก่อน VAT (บาท),สัดส่วน (%)\n';
      categoryReportData.forEach((c) => {
        csvContent += `"${c.name}",${c.count},${c.totalAmount},${c.pct.toFixed(2)}%\n`;
      });
    } else if (reportType === 'tax-invoice') {
      csvContent += 'ลำดับ,วันที่,เลขที่เอกสาร,ผู้ขาย,TIN 13 หลัก,สาขา,ประเภท,ยอดก่อน VAT (บาท),VAT 7% (บาท),ยอดรวมทั้งสิ้น (บาท)\n';
      filteredTxs.forEach((tx) => {
        csvContent += `${tx.no},"${tx.dateThai}","${tx.documentNo}","${tx.companyName}","${tx.tin}","${tx.branch}","${tx.billType}",${tx.price},${tx.vat},${tx.totalAmount}\n`;
      });
    } else {
      csvContent += 'เดือน (YYYY-MM),จำนวนบิล,ยอดก่อน VAT (บาท),VAT (บาท),ยอดรวมทั้งสิ้น (บาท)\n';
      monthlyReportData.forEach((m) => {
        csvContent += `"${m.month}",${m.count},${m.net},${m.vat},${m.gross}\n`;
      });
    }

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Expense_Report_${reportType}_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('ดาวน์โหลดไฟล์ CSV เรียบร้อยแล้ว', 'success');
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-2xs p-6 space-y-4 print:hidden">
        <div className="flex flex-wrap justify-between items-center gap-4">
          <div>
            <h2 className="text-lg font-bold text-[#0D47A1] flex items-center gap-2">
              <FileBarChart2 className="w-5 h-5 text-[#1565C0]" />
              <span>รายงานสรุปต้นทุนและการเงิน (Financial & Cost Reports)</span>
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              รายงานวิเคราะห์ต้นทุนโครงการ ภาษีซื้อ และหมวดหมู่ค่าใช้จ่าย
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleExportCsv}
              className="px-3.5 py-2 bg-white hover:bg-gray-50 text-[#1565C0] border border-[#1565C0] rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>ส่งออก CSV</span>
            </button>
            <button
              onClick={handlePrint}
              className="px-3.5 py-2 bg-[#1565C0] hover:bg-[#0D47A1] text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>พิมพ์รายงาน</span>
            </button>
          </div>
        </div>

        {/* Report Type Selector Tabs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-gray-100">
          <button
            onClick={() => setReportType('project')}
            className={`py-2 px-3 text-xs font-semibold rounded-lg flex items-center justify-center gap-2 transition-all cursor-pointer ${
              reportType === 'project'
                ? 'bg-[#1565C0] text-white shadow-xs'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            <Briefcase className="w-4 h-4" />
            <span>ต้นทุนรายโครงการ</span>
          </button>
          <button
            onClick={() => setReportType('category')}
            className={`py-2 px-3 text-xs font-semibold rounded-lg flex items-center justify-center gap-2 transition-all cursor-pointer ${
              reportType === 'category'
                ? 'bg-[#1565C0] text-white shadow-xs'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>แยกตามหมวดหมู่</span>
          </button>
          <button
            onClick={() => setReportType('tax-invoice')}
            className={`py-2 px-3 text-xs font-semibold rounded-lg flex items-center justify-center gap-2 transition-all cursor-pointer ${
              reportType === 'tax-invoice'
                ? 'bg-[#1565C0] text-white shadow-xs'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            <Receipt className="w-4 h-4" />
            <span>ภาษีซื้อ (VAT 7%)</span>
          </button>
          <button
            onClick={() => setReportType('monthly')}
            className={`py-2 px-3 text-xs font-semibold rounded-lg flex items-center justify-center gap-2 transition-all cursor-pointer ${
              reportType === 'monthly'
                ? 'bg-[#1565C0] text-white shadow-xs'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            <TrendingUp className="w-4 h-4" />
            <span>แนวโน้มรายเดือน</span>
          </button>
        </div>

        {/* Filter Toolbar */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2">
          <div>
            <label className="block text-[11px] font-medium text-gray-500 mb-1">เลือกโครงการ</label>
            <select
              value={selectedProjectId}
              onChange={(e) => setSelectedProjectId(e.target.value)}
              className="w-full h-9 px-2.5 text-xs border border-gray-200 rounded-lg bg-white focus:outline-none focus:border-[#1565C0]"
            >
              <option value="ALL">-- ทุกโครงการ --</option>
              {projects.map((p) => (
                <option key={p.projectId} value={p.projectId}>
                  {p.projectCode}: {p.projectName}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-gray-500 mb-1">ประเภทเอกสาร</label>
            <select
              value={selectedBillType}
              onChange={(e) => setSelectedBillType(e.target.value)}
              className="w-full h-9 px-2.5 text-xs border border-gray-200 rounded-lg bg-white focus:outline-none focus:border-[#1565C0]"
            >
              <option value="ALL">-- ทุกประเภท --</option>
              <option value="TAX BILL">TAX BILL (ใบกำกับภาษี)</option>
              <option value="CASH BILL">CASH BILL (บิลเงินสด)</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-gray-500 mb-1">ตั้งแต่วันที่</label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full h-9 px-2.5 text-xs border border-gray-200 rounded-lg bg-white focus:outline-none focus:border-[#1565C0]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-gray-500 mb-1">ถึงวันที่</label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-full h-9 px-2.5 text-xs border border-gray-200 rounded-lg bg-white focus:outline-none focus:border-[#1565C0]"
            />
          </div>
        </div>
      </div>

      {/* KPI Cards Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-2xs">
          <span className="text-xs text-gray-500 block">ยอดรวมก่อน VAT (Net)</span>
          <strong className="text-xl font-bold text-[#0D47A1] font-mono mt-1 block">
            {formatCurrency(kpis.totalNet)}
          </strong>
          <span className="text-[11px] text-gray-400 mt-1 block">ฐานภาษีและต้นทุนจริง</span>
        </div>

        <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-2xs">
          <span className="text-xs text-gray-500 block">ภาษีซื้อรวม (Input VAT 7%)</span>
          <strong className="text-xl font-bold text-emerald-700 font-mono mt-1 block">
            {formatCurrency(kpis.totalVat)}
          </strong>
          <span className="text-[11px] text-emerald-600 mt-1 block">{kpis.taxBillCount} ใบกำกับภาษี</span>
        </div>

        <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-2xs">
          <span className="text-xs text-gray-500 block">ยอดรวมทั้งสิ้น (Gross Total)</span>
          <strong className="text-xl font-bold text-gray-900 font-mono mt-1 block">
            {formatCurrency(kpis.totalGross)}
          </strong>
          <span className="text-[11px] text-gray-400 mt-1 block">รวมภาษีและบิลเงินสด</span>
        </div>

        <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-2xs">
          <span className="text-xs text-gray-500 block">จำนวนเอกสารในรายงาน</span>
          <strong className="text-xl font-bold text-indigo-800 font-mono mt-1 block">
            {kpis.totalDocs} ใบ
          </strong>
          <span className="text-[11px] text-gray-400 mt-1 block">
            TAX: {kpis.taxBillCount} | CASH: {kpis.cashBillCount}
          </span>
        </div>
      </div>

      {/* Report Content Table */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-2xs overflow-hidden">
        {/* Report 1: Project Cost */}
        {reportType === 'project' && (
          <div>
            <div className="px-6 py-4 border-b border-gray-200 bg-[#F8FAFC]">
              <h3 className="text-sm font-bold text-[#0D47A1]">
                รายงานสรุปต้นทุนเปรียบเทียบงบประมาณตามโครงการ
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-gray-50 text-gray-600 border-b border-gray-200 font-medium">
                  <tr>
                    <th className="py-3 px-4">รหัสโครงการ</th>
                    <th className="py-3 px-4">ชื่อโครงการ</th>
                    <th className="py-3 px-4 text-right">มูลค่าสัญญา</th>
                    <th className="py-3 px-4 text-right">เบิกใช้ก่อน VAT</th>
                    <th className="py-3 px-4 text-right">งบคงเหลือ</th>
                    <th className="py-3 px-4 text-center">สัดส่วน (% Cost)</th>
                    <th className="py-3 px-4 text-center">สถานะงบ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 font-mono">
                  {projectReportData.map((p) => (
                    <tr key={p.projectId} className="hover:bg-blue-50/30">
                      <td className="py-3 px-4 font-bold text-[#0D47A1]">{p.projectCode}</td>
                      <td className="py-3 px-4 font-sans font-medium text-gray-900">{p.projectName}</td>
                      <td className="py-3 px-4 text-right font-medium text-gray-700">{formatCurrency(p.projectValue)}</td>
                      <td className="py-3 px-4 text-right font-bold text-blue-900">{formatCurrency(p.actualNet)}</td>
                      <td className="py-3 px-4 text-right font-bold text-emerald-700">{formatCurrency(p.remaining)}</td>
                      <td className="py-3 px-4 text-center">
                        <div className="flex items-center justify-center gap-2">
                          <div className="w-16 h-2 bg-gray-200 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                p.pct > 90 ? 'bg-red-500' : p.pct > 70 ? 'bg-amber-500' : 'bg-emerald-500'
                              }`}
                              style={{ width: `${Math.min(100, p.pct)}%` }}
                            />
                          </div>
                          <span className="font-bold">{p.pct.toFixed(1)}%</span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-center font-sans">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            p.pct >= 100
                              ? 'bg-red-100 text-red-800'
                              : p.pct > 80
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {p.pct >= 100 ? 'เกินงบ' : p.pct > 80 ? 'เฝ้าระวัง' : 'ปกติ'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Report 2: Category Breakdown */}
        {reportType === 'category' && (
          <div>
            <div className="px-6 py-4 border-b border-gray-200 bg-[#F8FAFC]">
              <h3 className="text-sm font-bold text-[#0D47A1]">
                รายงานสรุปค่าใช้จ่ายแยกตามหมวดหมู่ (10 Categories)
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-gray-50 text-gray-600 border-b border-gray-200 font-medium">
                  <tr>
                    <th className="py-3 px-4">หมวดค่าใช้จ่าย</th>
                    <th className="py-3 px-4 text-center">จำนวนบิล</th>
                    <th className="py-3 px-4 text-right">ยอดรวมก่อน VAT</th>
                    <th className="py-3 px-4 text-right">สัดส่วนค่าใช้จ่าย (%)</th>
                    <th className="py-3 px-4 text-left">กราฟสัดส่วน</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {categoryReportData.map((c, idx) => (
                    <tr key={idx} className="hover:bg-blue-50/30">
                      <td className={`py-3 px-4 font-semibold ${c.isDiscount ? 'text-red-600' : 'text-gray-900'}`}>
                        {c.name}
                      </td>
                      <td className="py-3 px-4 text-center font-mono">{c.count} รายการ</td>
                      <td
                        className={`py-3 px-4 text-right font-mono font-bold ${
                          c.isDiscount ? 'text-red-600' : 'text-[#0D47A1]'
                        }`}
                      >
                        {c.isDiscount ? '-' : ''}
                        {formatCurrency(c.totalAmount)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold">{c.pct.toFixed(2)}%</td>
                      <td className="py-3 px-4">
                        {!c.isDiscount && (
                          <div className="w-36 h-2.5 bg-gray-200 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-[#1565C0] rounded-full"
                              style={{ width: `${Math.min(100, Math.max(0, c.pct))}%` }}
                            />
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Report 3: Tax Invoices & VAT 7% */}
        {reportType === 'tax-invoice' && (
          <div>
            <div className="px-6 py-4 border-b border-gray-200 bg-[#F8FAFC] flex justify-between items-center">
              <div>
                <h3 className="text-sm font-bold text-[#0D47A1]">รายงานภาษีซื้อ (Input Tax Report)</h3>
                <span className="text-[11px] text-gray-500">สำหรับตรวจสอบยื่นแบบ ภ.พ. 30</span>
              </div>
              <div className="text-xs text-right">
                <span className="text-gray-500">รวมภาษีซื้อ 7%:</span>{' '}
                <strong className="text-emerald-700 font-mono text-sm">{formatCurrency(kpis.totalVat)}</strong>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-gray-50 text-gray-600 border-b border-gray-200 font-medium">
                  <tr>
                    <th className="py-3 px-3 text-center">ลำดับ</th>
                    <th className="py-3 px-3">วันที่</th>
                    <th className="py-3 px-3">เลขที่เอกสาร</th>
                    <th className="py-3 px-4">ชื่อผู้ขาย</th>
                    <th className="py-3 px-3">เลขประจำตัวผู้เสียภาษี</th>
                    <th className="py-3 px-3">สาขา</th>
                    <th className="py-3 px-3 text-right">มูลค่าก่อน VAT</th>
                    <th className="py-3 px-3 text-right">ภาษี VAT 7%</th>
                    <th className="py-3 px-3 text-right">ยอดรวมทั้งสิ้น</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 font-mono">
                  {filteredTxs.map((tx) => (
                    <tr key={tx.recordId} className="hover:bg-blue-50/30">
                      <td className="py-2.5 px-3 text-center font-bold text-gray-500">{tx.no}</td>
                      <td className="py-2.5 px-3 font-sans">{tx.dateThai}</td>
                      <td className="py-2.5 px-3 font-bold text-[#0D47A1]">{tx.documentNo}</td>
                      <td className="py-2.5 px-4 font-sans font-medium text-gray-900">{tx.companyName}</td>
                      <td className="py-2.5 px-3">{tx.tin || '-'}</td>
                      <td className="py-2.5 px-3 font-sans">{tx.branch}</td>
                      <td className="py-2.5 px-3 text-right text-gray-800">{formatCurrency(tx.price)}</td>
                      <td className="py-2.5 px-3 text-right font-bold text-emerald-700">{formatCurrency(tx.vat)}</td>
                      <td className="py-2.5 px-3 text-right font-bold text-[#0D47A1]">{formatCurrency(tx.totalAmount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Report 4: Monthly Trend */}
        {reportType === 'monthly' && (
          <div>
            <div className="px-6 py-4 border-b border-gray-200 bg-[#F8FAFC]">
              <h3 className="text-sm font-bold text-[#0D47A1]">สรุปยอดค่าใช้จ่ายรายเดือน (Monthly Summary)</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-gray-50 text-gray-600 border-b border-gray-200 font-medium">
                  <tr>
                    <th className="py-3 px-4">เดือน (Month)</th>
                    <th className="py-3 px-4 text-center">จำนวนบิล (Docs)</th>
                    <th className="py-3 px-4 text-right">ยอดก่อน VAT (Net)</th>
                    <th className="py-3 px-4 text-right">ภาษีมูลค่าเพิ่ม (VAT)</th>
                    <th className="py-3 px-4 text-right">ยอดรวมทั้งสิ้น (Gross)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 font-mono">
                  {monthlyReportData.map((m) => (
                    <tr key={m.month} className="hover:bg-blue-50/30">
                      <td className="py-3 px-4 font-bold text-[#0D47A1]">{m.month}</td>
                      <td className="py-3 px-4 text-center">{m.count} ใบ</td>
                      <td className="py-3 px-4 text-right font-medium text-gray-800">{formatCurrency(m.net)}</td>
                      <td className="py-3 px-4 text-right font-bold text-emerald-700">{formatCurrency(m.vat)}</td>
                      <td className="py-3 px-4 text-right font-bold text-[#0D47A1]">{formatCurrency(m.gross)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
