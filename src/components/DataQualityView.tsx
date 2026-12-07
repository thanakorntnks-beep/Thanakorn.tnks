import React, { useState, useMemo } from 'react';
import {
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  HelpCircle,
  Search,
  Filter,
  ArrowRight,
  RefreshCw,
  Wrench,
  Check
} from 'lucide-react';
import { ExpenseTransaction } from '../types/expense';

interface DataQualityViewProps {
  transactions: ExpenseTransaction[];
  onSelectEditExpense: (tx: ExpenseTransaction) => void;
  showToast: (msg: string, type: 'success' | 'error' | 'warning' | 'info') => void;
}

interface IssueItem {
  id: string;
  tx: ExpenseTransaction;
  type: 'DUPLICATE' | 'TIN_MISSING' | 'VAT_MISMATCH' | 'ALLOCATION_DIFF' | 'SITE_MISSING';
  severity: 'HIGH' | 'MEDIUM' | 'LOW';
  title: string;
  description: string;
  suggestedAction: string;
}

export const DataQualityView: React.FC<DataQualityViewProps> = ({
  transactions,
  onSelectEditExpense,
  showToast
}) => {
  const [filterType, setFilterType] = useState<string>('ALL');
  const [filterSeverity, setFilterSeverity] = useState<string>('ALL');
  const [search, setSearch] = useState<string>('');
  const [acknowledgedIds, setAcknowledgedIds] = useState<string[]>([]);

  // Scan transactions for accounting issues
  const allIssues = useMemo(() => {
    const issues: IssueItem[] = [];
    const activeTxs = transactions.filter((t) => t.recordStatus !== 'DELETED');

    // 1. Duplicate check map
    const docMap: Record<string, ExpenseTransaction[]> = {};
    activeTxs.forEach((tx) => {
      const key = `${tx.documentNo.trim().toLowerCase()}|||${tx.companyName.trim().toLowerCase()}`;
      if (!docMap[key]) docMap[key] = [];
      docMap[key].push(tx);
    });

    Object.values(docMap).forEach((group) => {
      if (group.length > 1) {
        group.forEach((tx) => {
          issues.push({
            id: `dup_${tx.recordId}`,
            tx,
            type: 'DUPLICATE',
            severity: 'HIGH',
            title: 'พบเลขที่เอกสารและผู้ขายซ้ำซ้อน',
            description: `เลขที่เอกสาร ${tx.documentNo} ของบริษัท ${tx.companyName} มีการลงบัญชีซ้ำ ${group.length} ครั้ง`,
            suggestedAction: 'ตรวจสอบใบเสร็จต้นฉบับ หากเป็นการบันทึกซ้ำให้ลบรายการ หรือแก้ไขเลขที่เอกสาร'
          });
        });
      }
    });

    // 2. Scan each individual transaction
    activeTxs.forEach((tx) => {
      // Missing TIN for TAX BILL
      if (tx.billType === 'TAX BILL') {
        const cleanTin = (tx.tin || '').replace(/\D/g, '');
        if (!cleanTin || cleanTin.length !== 13) {
          issues.push({
            id: `tin_${tx.recordId}`,
            tx,
            type: 'TIN_MISSING',
            severity: 'MEDIUM',
            title: 'เลขประจำตัวผู้เสียภาษี (TIN) ไม่ครบ 13 หลัก',
            description: `ใบกำกับภาษีต้องระบุ TIN 13 หลัก (ปัจจุบันระบุ: "${tx.tin || 'ว่าง'}")`,
            suggestedAction: 'ตรวจสอบใบกำกับภาษีจากผู้ขายและระบุเลข 13 หลักเพื่อใช้ยื่นภาษีซื้อ'
          });
        }

        // VAT Mismatch Check (tolerance > 0.05)
        const expectedVat = Math.round((tx.price * 0.07 + Number.EPSILON) * 100) / 100;
        const vatDiff = Math.abs(tx.vat - expectedVat);
        if (vatDiff > 0.05) {
          issues.push({
            id: `vat_${tx.recordId}`,
            tx,
            type: 'VAT_MISMATCH',
            severity: 'MEDIUM',
            title: 'ภาษีมูลค่าเพิ่ม (VAT) คลาดเคลื่อนจาก 7%',
            description: `ยอดก่อน VAT ${tx.price.toLocaleString()} ฿ ควรมี VAT 7% = ${expectedVat.toFixed(2)} ฿ แต่ระบุ ${tx.vat.toFixed(2)} ฿ (ผลต่าง ${vatDiff.toFixed(2)} ฿)`,
            suggestedAction: 'ตรวจสอบยอดในใบกำกับภาษีว่ามีการปัดเศษหรือมีสินค้าบางรายการที่ไม่มี VAT หรือไม่'
          });
        }
      }

      // Allocation Difference Check (> 0.03)
      if (Math.abs(tx.difference) > 0.03) {
        issues.push({
          id: `diff_${tx.recordId}`,
          tx,
          type: 'ALLOCATION_DIFF',
          severity: 'HIGH',
          title: 'ยอดจัดหมวดค่าใช้จ่ายไม่สมดุลกับยอดบิล',
          description: `ยอดจัดหมวดไม่ตรงกับยอดก่อน VAT มีผลต่าง ${tx.difference.toFixed(2)} บาท`,
          suggestedAction: 'ตรวจสอบการแบ่ง 10 หมวดค่าใช้จ่ายว่ารวมกันเท่ากับยอดก่อน VAT หรือไม่'
        });
      }

      // Site missing
      if (!tx.site || tx.site.trim() === '') {
        issues.push({
          id: `site_${tx.recordId}`,
          tx,
          type: 'SITE_MISSING',
          severity: 'LOW',
          title: 'ไม่ได้ระบุโครงการ / ไซต์งาน',
          description: 'รายการนี้ไม่ได้ระบุโครงการ ทำให้ไม่สามารถวิเคราะห์ต้นทุนรายไซต์ได้',
          suggestedAction: 'แก้ไขรายการและเลือกไซต์งานที่เกี่ยวข้อง'
        });
      }
    });

    return issues;
  }, [transactions]);

  // Filter issues
  const filteredIssues = useMemo(() => {
    return allIssues.filter((issue) => {
      if (acknowledgedIds.includes(issue.id)) return false;
      if (filterType !== 'ALL' && issue.type !== filterType) return false;
      if (filterSeverity !== 'ALL' && issue.severity !== filterSeverity) return false;
      if (search) {
        const q = search.toLowerCase();
        const match =
          issue.tx.documentNo.toLowerCase().includes(q) ||
          issue.tx.companyName.toLowerCase().includes(q) ||
          issue.title.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [allIssues, filterType, filterSeverity, search, acknowledgedIds]);

  // Health Score Calculation
  const healthScore = useMemo(() => {
    const totalTxs = Math.max(1, transactions.filter((t) => t.recordStatus !== 'DELETED').length);
    const criticalCount = allIssues.filter((i) => i.severity === 'HIGH').length;
    const warningCount = allIssues.filter((i) => i.severity === 'MEDIUM').length;

    const penalty = criticalCount * 8 + warningCount * 3;
    const score = Math.max(0, Math.min(100, Math.round(100 - (penalty / totalTxs) * 10)));
    return score;
  }, [transactions, allIssues]);

  const handleAcknowledge = (id: string) => {
    setAcknowledgedIds((prev) => [...prev, id]);
    showToast('รับทราบข้อผิดพลาดเรียบร้อยแล้ว', 'info');
  };

  const handleFix = (tx: ExpenseTransaction) => {
    onSelectEditExpense(tx);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-2xs p-6 space-y-4">
        <div className="flex flex-wrap justify-between items-center gap-4">
          <div>
            <h2 className="text-lg font-bold text-[#0D47A1] flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-[#1565C0]" />
              <span>ตรวจสอบคุณภาพข้อมูลทางบัญชี (Data Quality & Audit Scanner)</span>
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              สแกนความผิดปกติของฐานข้อมูล Google Sheets เช่น เอกสารซ้ำ, เลขผู้เสียภาษีไม่ครบ, ผลต่าง VAT
            </p>
          </div>

          <button
            onClick={() => { setAcknowledgedIds([]); showToast('สแกนตรวจสอบฐานข้อมูลทั้งหมดใหม่เรียบร้อย', 'success'); }}
            className="px-3.5 py-2 bg-white hover:bg-gray-50 text-[#1565C0] border border-[#1565C0] rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>สแกนข้อมูลใหม่ (Re-scan)</span>
          </button>
        </div>

        {/* Filters Toolbar */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-gray-100">
          <div>
            <label className="block text-[11px] font-medium text-gray-500 mb-1">ประเภทความผิดปกติ</label>
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="w-full h-9 px-2.5 text-xs border border-gray-200 rounded-lg bg-white focus:outline-none focus:border-[#1565C0]"
            >
              <option value="ALL">-- ทุกประเภทความผิดปกติ --</option>
              <option value="DUPLICATE">เลขที่เอกสารซ้ำซ้อน (Duplicate)</option>
              <option value="ALLOCATION_DIFF">ผลต่างยอดจัดหมวด (Unbalanced)</option>
              <option value="TIN_MISSING">เลขผู้เสียภาษีไม่ครบ 13 หลัก</option>
              <option value="VAT_MISMATCH">ภาษี VAT คลาดเคลื่อน</option>
              <option value="SITE_MISSING">ไม่ได้ระบุไซต์งาน</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-gray-500 mb-1">ระดับความสำคัญ</label>
            <select
              value={filterSeverity}
              onChange={(e) => setFilterSeverity(e.target.value)}
              className="w-full h-9 px-2.5 text-xs border border-gray-200 rounded-lg bg-white focus:outline-none focus:border-[#1565C0]"
            >
              <option value="ALL">-- ทุกระดับความสำคัญ --</option>
              <option value="HIGH">ระดับสูง (High Severity)</option>
              <option value="MEDIUM">ระดับปานกลาง (Medium)</option>
              <option value="LOW">ระดับต่ำ (Low / Info)</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-gray-500 mb-1">ค้นหาเอกสาร</label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-gray-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ค้นหาเลขที่เอกสาร หรือ ชื่อผู้ขาย..."
                className="w-full h-9 pl-8 pr-3 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-[#1565C0]"
              />
            </div>
          </div>
        </div>
      </div>

      {/* KPI Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-2xs">
          <span className="text-xs text-gray-500 block">คะแนนความสมบูรณ์ข้อมูล</span>
          <div className="flex items-baseline gap-2 mt-1">
            <strong
              className={`text-2xl font-bold font-mono ${
                healthScore >= 90 ? 'text-emerald-600' : healthScore >= 75 ? 'text-amber-600' : 'text-red-600'
              }`}
            >
              {healthScore}%
            </strong>
            <span className="text-xs text-gray-400">Quality Score</span>
          </div>
          <div className="w-full h-2 bg-gray-100 rounded-full mt-2 overflow-hidden">
            <div
              className={`h-full rounded-full ${
                healthScore >= 90 ? 'bg-emerald-500' : healthScore >= 75 ? 'bg-amber-500' : 'bg-red-500'
              }`}
              style={{ width: `${healthScore}%` }}
            />
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-2xs">
          <span className="text-xs text-gray-500 block">ข้อผิดพลาดที่พบทั้งหมด</span>
          <strong className="text-2xl font-bold text-gray-900 font-mono mt-1 block">
            {allIssues.length} รายการ
          </strong>
          <span className="text-[11px] text-gray-400 mt-1 block">
            คงเหลือต้องจัดการ: {filteredIssues.length}
          </span>
        </div>

        <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-2xs">
          <span className="text-xs text-gray-500 block">ระดับวิกฤต (High Severity)</span>
          <strong className="text-2xl font-bold text-red-600 font-mono mt-1 block">
            {allIssues.filter((i) => i.severity === 'HIGH').length} รายการ
          </strong>
          <span className="text-[11px] text-red-500 mt-1 block">เอกสารซ้ำ หรือ ผลต่างไม่ตรง</span>
        </div>

        <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-2xs">
          <span className="text-xs text-gray-500 block">ระดับเฝ้าระวัง (Medium)</span>
          <strong className="text-2xl font-bold text-amber-600 font-mono mt-1 block">
            {allIssues.filter((i) => i.severity === 'MEDIUM').length} รายการ
          </strong>
          <span className="text-[11px] text-amber-600 mt-1 block">TIN ไม่ครบ หรือ VAT ปัดเศษ</span>
        </div>
      </div>

      {/* Issues List */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-2xs overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200 bg-[#F8FAFC] flex justify-between items-center">
          <h3 className="text-sm font-bold text-[#0D47A1]">
            รายการที่ต้องตรวจสอบและปรับปรุง ({filteredIssues.length})
          </h3>
          {acknowledgedIds.length > 0 && (
            <span className="text-xs text-emerald-700 font-medium">
              รับทราบแล้ว {acknowledgedIds.length} รายการ
            </span>
          )}
        </div>

        {filteredIssues.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto" />
            <h4 className="text-base font-bold text-gray-800">ไม่พบความผิดปกติในเกณฑ์ที่เลือก</h4>
            <p className="text-xs text-gray-500 max-w-md mx-auto">
              ฐานข้อมูลค่าใช้จ่ายมีความสมบูรณ์ถูกต้องตามเกณฑ์มาตรฐานบัญชี
            </p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {filteredIssues.map((issue) => (
              <div key={issue.id} className="p-5 hover:bg-gray-50/70 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1.5 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        issue.severity === 'HIGH'
                          ? 'bg-red-100 text-red-800'
                          : issue.severity === 'MEDIUM'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-blue-100 text-blue-800'
                      }`}
                    >
                      {issue.severity === 'HIGH' ? 'ความสำคัญสูง' : issue.severity === 'MEDIUM' ? 'ปานกลาง' : 'แจ้งเตือน'}
                    </span>
                    <strong className="text-xs text-gray-900">{issue.title}</strong>
                    <span className="text-xs font-mono font-bold text-[#0D47A1]">
                      #{issue.tx.no} ({issue.tx.documentNo})
                    </span>
                  </div>

                  <p className="text-xs text-gray-600 leading-relaxed">{issue.description}</p>

                  <div className="text-[11px] text-gray-500 flex flex-wrap items-center gap-x-4 gap-y-1 pt-1">
                    <span>วันที่: <strong className="font-mono text-gray-700">{issue.tx.dateThai}</strong></span>
                    <span>ผู้ขาย: <strong className="text-gray-700">{issue.tx.companyName}</strong></span>
                    <span>ยอดเงิน: <strong className="font-mono text-gray-800">{issue.tx.totalAmount.toLocaleString()} ฿</strong></span>
                    <span className="text-blue-700">คำแนะนำ: {issue.suggestedAction}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => handleAcknowledge(issue.id)}
                    className="px-3 py-1.5 text-xs text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors cursor-pointer"
                  >
                    รับทราบ
                  </button>
                  <button
                    onClick={() => handleFix(issue.tx)}
                    className="px-3.5 py-1.5 bg-[#1565C0] hover:bg-[#0D47A1] text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
                  >
                    <Wrench className="w-3.5 h-3.5" />
                    <span>แก้ไขรายการ</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
