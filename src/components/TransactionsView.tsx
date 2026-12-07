import React, { useState, useMemo } from 'react';
import {
  Search,
  Filter,
  RefreshCw,
  Eye,
  Edit,
  Trash2,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  FilePlus,
  CheckCircle2,
  AlertCircle,
  X,
  Calendar,
  Building,
  Briefcase,
  Layers,
  Receipt,
  FileText
} from 'lucide-react';
import { ExpenseTransaction, MasterData } from '../types/expense';
import { ProjectMaster } from '../types/project';

interface TransactionsViewProps {
  transactions: ExpenseTransaction[];
  masterData: MasterData;
  projects: ProjectMaster[];
  isLoading: boolean;
  lastSyncedAt?: string;
  onRefresh: () => void;
  onAddNew: () => void;
  onEdit: (tx: ExpenseTransaction) => void;
  onDelete: (tx: ExpenseTransaction) => void;
  canEdit: boolean;
  canDelete: boolean;
  showToast: (msg: string, type: 'success' | 'error' | 'warning' | 'info') => void;
}

export const TransactionsView: React.FC<TransactionsViewProps> = ({
  transactions,
  masterData,
  projects,
  isLoading,
  lastSyncedAt,
  onRefresh,
  onAddNew,
  onEdit,
  onDelete,
  canEdit,
  canDelete,
  showToast
}) => {
  // Global & specific filters
  const [search, setSearch] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [filterDocNo, setFilterDocNo] = useState('');
  const [filterCompany, setFilterCompany] = useState('');
  const [filterProject, setFilterProject] = useState('');
  const [filterBillType, setFilterBillType] = useState('');
  const [filterCategory, setFilterCategory] = useState('');

  // Pagination
  const [pageSize, setPageSize] = useState<number>(25);
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Detail Modal
  const [selectedTx, setSelectedTx] = useState<ExpenseTransaction | null>(null);

  // Filter logic
  const filteredList = useMemo(() => {
    return transactions.filter((tx) => {
      if (tx.recordStatus === 'DELETED') return false;

      // Global search
      if (search) {
        const q = search.toLowerCase();
        const matchGlobal =
          tx.documentNo.toLowerCase().includes(q) ||
          tx.companyName.toLowerCase().includes(q) ||
          tx.description.toLowerCase().includes(q) ||
          tx.site.toLowerCase().includes(q) ||
          tx.tin.includes(q);
        if (!matchGlobal) return false;
      }

      // Date Range
      if (dateFrom && tx.date < dateFrom) return false;
      if (dateTo && tx.date > dateTo) return false;

      // Doc No
      if (filterDocNo && !tx.documentNo.toLowerCase().includes(filterDocNo.toLowerCase())) {
        return false;
      }

      // Company
      if (filterCompany && !tx.companyName.toLowerCase().includes(filterCompany.toLowerCase())) {
        return false;
      }

      // Project / Site
      if (filterProject && tx.site !== filterProject && tx.projectId !== filterProject) {
        return false;
      }

      // Bill Type
      if (filterBillType && tx.billType !== filterBillType) {
        return false;
      }

      // Category filter (must have spending in that category)
      if (filterCategory) {
        const catAmount = (tx as any)[filterCategory];
        if (!catAmount || catAmount <= 0) return false;
      }

      return true;
    });
  }, [
    transactions,
    search,
    dateFrom,
    dateTo,
    filterDocNo,
    filterCompany,
    filterProject,
    filterBillType,
    filterCategory
  ]);

  // Pagination calculation
  const totalItems = filteredList.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const validCurrentPage = Math.min(currentPage, totalPages);

  const paginatedList = useMemo(() => {
    const start = (validCurrentPage - 1) * pageSize;
    return filteredList.slice(start, start + pageSize);
  }, [filteredList, validCurrentPage, pageSize]);

  const startIndex = totalItems === 0 ? 0 : (validCurrentPage - 1) * pageSize + 1;
  const endIndex = Math.min(validCurrentPage * pageSize, totalItems);

  const resetFilters = () => {
    setSearch('');
    setDateFrom('');
    setDateTo('');
    setFilterDocNo('');
    setFilterCompany('');
    setFilterProject('');
    setFilterBillType('');
    setFilterCategory('');
    setCurrentPage(1);
  };

  const hasActiveFilters =
    search ||
    dateFrom ||
    dateTo ||
    filterDocNo ||
    filterCompany ||
    filterProject ||
    filterBillType ||
    filterCategory;

  const formatCurrency = (val: number) => {
    return '฿' + val.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  return (
    <div className="space-y-4">
      {/* Top Header Card */}
      <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-2xs flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold">
              <FileSpreadsheet className="w-4.5 h-4.5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#0D47A1]">
                รายการค่าใช้จ่าย / Transactions (Google Sheet Live Database)
              </h2>
              <p className="text-xs text-gray-500 mt-0.5">
                อ่านข้อมูลโดยตรงจากชีต <strong>Summary</strong> แถวที่ 6 เป็นต้นไป (ซิงค์อัตโนมัติ)
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {lastSyncedAt && (
            <span className="text-[11px] text-gray-500 hidden sm:inline-block font-mono bg-gray-50 px-2.5 py-1 rounded-md border border-gray-100">
              อัปเดตล่าสุด: {lastSyncedAt}
            </span>
          )}

          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-gray-50 text-[#1565C0] border border-[#1565C0] rounded-lg text-xs font-semibold transition-all cursor-pointer shadow-2xs disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>{isLoading ? 'กำลังโหลดข้อมูล...' : 'รีเฟรชข้อมูล'}</span>
          </button>

          <button
            type="button"
            onClick={onAddNew}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-[#1565C0] hover:bg-[#0D47A1] text-white rounded-lg text-xs font-semibold transition-all cursor-pointer shadow-xs"
          >
            <FilePlus className="w-4 h-4" />
            <span>+ บันทึกค่าใช้จ่ายใหม่</span>
          </button>
        </div>
      </div>

      {/* Advanced Filter Panel */}
      <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-2xs space-y-3">
        {/* Row 1: Global Search & Quick info */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[280px]">
            <Search className="w-4 h-4 absolute left-3 top-3 text-gray-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="ค้นหาเลขที่เอกสาร, บริษัท, รายละเอียด, โครงการ, เลขผู้เสียภาษี (TIN)..."
              className="w-full h-10 pl-9 pr-3 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-[#1565C0]"
            />
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="text-xs text-rose-600 hover:text-rose-800 font-semibold flex items-center gap-1 px-3 py-1.5 rounded-lg border border-rose-200 hover:bg-rose-50 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" /> ล้างตัวกรองทั้งหมด
            </button>
          )}
        </div>

        {/* Row 2: Specific Filters */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 pt-2 border-t border-gray-100 text-xs">
          <div>
            <label className="block text-[11px] font-medium text-gray-500 mb-1">วันที่เริ่มต้น</label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full h-8.5 px-2 border border-gray-200 rounded-lg bg-white focus:outline-none focus:border-[#1565C0]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-gray-500 mb-1">วันที่สิ้นสุด</label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full h-8.5 px-2 border border-gray-200 rounded-lg bg-white focus:outline-none focus:border-[#1565C0]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-gray-500 mb-1">เลขที่เอกสาร</label>
            <input
              type="text"
              value={filterDocNo}
              onChange={(e) => {
                setFilterDocNo(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="เช่น INV-..."
              className="w-full h-8.5 px-2 border border-gray-200 rounded-lg bg-white focus:outline-none focus:border-[#1565C0]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-gray-500 mb-1">บริษัท / ผู้ขาย</label>
            <input
              type="text"
              value={filterCompany}
              onChange={(e) => {
                setFilterCompany(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="ชื่อผู้ขาย..."
              className="w-full h-8.5 px-2 border border-gray-200 rounded-lg bg-white focus:outline-none focus:border-[#1565C0]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-gray-500 mb-1">โครงการ / ไซต์</label>
            <select
              value={filterProject}
              onChange={(e) => {
                setFilterProject(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full h-8.5 px-2 border border-gray-200 rounded-lg bg-white focus:outline-none focus:border-[#1565C0]"
            >
              <option value="">-- ทั้งหมด --</option>
              {projects.map((p) => (
                <option key={p.projectId} value={p.projectName}>
                  {p.projectCode}: {p.projectName}
                </option>
              ))}
              {masterData.sites
                .filter((s) => !projects.some((p) => p.projectName === s))
                .map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-gray-500 mb-1">ประเภทบิล</label>
            <select
              value={filterBillType}
              onChange={(e) => {
                setFilterBillType(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full h-8.5 px-2 border border-gray-200 rounded-lg bg-white focus:outline-none focus:border-[#1565C0]"
            >
              <option value="">-- ทุกประเภท --</option>
              <option value="TAX BILL">TAX BILL (มี VAT)</option>
              <option value="CASH BILL">CASH BILL (ไม่มี VAT)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Transactions Data Table */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#F8FAFC] text-gray-600 font-semibold border-b border-gray-200 uppercase tracking-tight">
              <tr>
                <th className="px-3.5 py-3 text-center">ลำดับ</th>
                <th className="px-3.5 py-3">วันที่</th>
                <th className="px-3.5 py-3">เลขที่เอกสาร</th>
                <th className="px-3.5 py-3">บริษัท</th>
                <th className="px-3.5 py-3">รายละเอียด</th>
                <th className="px-3.5 py-3">โครงการ</th>
                <th className="px-3.5 py-3 text-right">ก่อน VAT</th>
                <th className="px-3.5 py-3 text-right">VAT</th>
                <th className="px-3.5 py-3 text-right">ยอดรวม</th>
                <th className="px-3.5 py-3 text-center">ประเภทบิล</th>
                <th className="px-3.5 py-3">ผู้บันทึก</th>
                <th className="px-3.5 py-3 text-center">จัดการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 font-mono">
              {paginatedList.length === 0 ? (
                <tr>
                  <td colSpan={12} className="py-12 text-center text-gray-400 font-sans">
                    <FileSpreadsheet className="w-8 h-8 mx-auto text-gray-300 mb-2" />
                    <p className="text-sm font-medium">ไม่พบข้อมูลค่าใช้จ่ายตามเงื่อนไข</p>
                    <p className="text-xs text-gray-400 mt-1">
                      กดปุ่ม "รีเฟรชข้อมูล" ด้านบนเพื่อดึงข้อมูลสดจาก Google Sheet
                    </p>
                  </td>
                </tr>
              ) : (
                paginatedList.map((tx) => (
                  <tr key={tx.recordId} className="hover:bg-blue-50/40 transition-colors">
                    <td className="px-3.5 py-3 text-center text-gray-400">{tx.no}</td>
                    <td className="px-3.5 py-3 text-gray-700 whitespace-nowrap font-sans">{tx.dateThai}</td>
                    <td className="px-3.5 py-3 font-semibold text-gray-900 font-mono">{tx.documentNo}</td>
                    <td className="px-3.5 py-3 font-sans text-gray-900 max-w-[150px] truncate" title={tx.companyName}>
                      {tx.companyName}
                    </td>
                    <td className="px-3.5 py-3 font-sans text-gray-600 max-w-[160px] truncate" title={tx.description}>
                      {tx.description || '-'}
                    </td>
                    <td className="px-3.5 py-3 font-sans text-gray-700 max-w-[150px] truncate text-[11px]" title={tx.site}>
                      {tx.site}
                    </td>
                    <td className="px-3.5 py-3 text-right font-medium text-gray-800">
                      {formatCurrency(tx.price)}
                    </td>
                    <td className="px-3.5 py-3 text-right text-gray-500">
                      {formatCurrency(tx.vat)}
                    </td>
                    <td className="px-3.5 py-3 text-right font-bold text-[#0D47A1]">
                      {formatCurrency(tx.totalAmount)}
                    </td>
                    <td className="px-3.5 py-3 text-center font-sans">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          tx.billType === 'TAX BILL'
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {tx.billType}
                      </span>
                    </td>
                    <td className="px-3.5 py-3 font-sans text-gray-500 text-[11px] whitespace-nowrap">
                      {tx.createdBy || 'Sheet'}
                    </td>
                    <td className="px-3.5 py-3 text-center whitespace-nowrap font-sans">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          type="button"
                          onClick={() => setSelectedTx(tx)}
                          className="p-1.5 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-md transition-colors cursor-pointer"
                          title="ดูรายละเอียดเอกสาร"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>

                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => onEdit(tx)}
                            className="p-1.5 text-gray-500 hover:text-[#1565C0] hover:bg-blue-50 rounded-md transition-colors cursor-pointer"
                            title="แก้ไขรายการ"
                          >
                            <Edit className="w-3.5 h-3.5" />
                          </button>
                        )}

                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => onDelete(tx)}
                            className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                            title="ลบรายการ"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        <div className="px-5 py-3.5 bg-gray-50/80 border-t border-gray-200 flex flex-wrap items-center justify-between gap-3 text-xs text-gray-600 font-sans">
          <div className="flex items-center gap-4">
            <span className="font-medium">
              แสดง {startIndex}-{endIndex} จาก {totalItems} รายการ
            </span>

            <div className="flex items-center gap-1.5">
              <span>แสดงแถว:</span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="h-7 px-2 border border-gray-200 rounded bg-white text-xs font-semibold focus:outline-none focus:border-[#1565C0]"
              >
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={validCurrentPage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="p-1.5 rounded border border-gray-200 bg-white hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <span className="px-3 py-1 font-mono text-xs font-semibold text-gray-700">
              หน้า {validCurrentPage} / {totalPages}
            </span>

            <button
              type="button"
              disabled={validCurrentPage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="p-1.5 rounded border border-gray-200 bg-white hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Transaction Detail Drawer / Modal */}
      {selectedTx && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            {/* Header */}
            <div className="flex justify-between items-center border-b border-gray-100 pb-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600 bg-blue-50 px-2 py-0.5 rounded">
                  Transaction Detail
                </span>
                <h3 className="text-base font-bold text-[#0D47A1] mt-1">
                  เลขที่เอกสาร: {selectedTx.documentNo}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTx(null)}
                className="text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Document Info Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-gray-50/70 p-4 rounded-xl text-xs">
              <div>
                <span className="text-gray-400 block text-[10px]">วันที่ (Date)</span>
                <strong className="text-gray-900">{selectedTx.dateThai}</strong>
              </div>
              <div>
                <span className="text-gray-400 block text-[10px]">บริษัท / ผู้ขาย</span>
                <strong className="text-gray-900">{selectedTx.companyName}</strong>
              </div>
              <div>
                <span className="text-gray-400 block text-[10px]">เลขผู้เสียภาษี (TIN)</span>
                <strong className="text-gray-900 font-mono">{selectedTx.tin || '-'}</strong>
              </div>
              <div>
                <span className="text-gray-400 block text-[10px]">สาขา (Branch)</span>
                <strong className="text-gray-900">{selectedTx.branch || 'สำนักงานใหญ่'}</strong>
              </div>
              <div>
                <span className="text-gray-400 block text-[10px]">โครงการ / ไซต์งาน</span>
                <strong className="text-blue-900">{selectedTx.site}</strong>
              </div>
              <div>
                <span className="text-gray-400 block text-[10px]">ประเภทเอกสาร</span>
                <strong
                  className={
                    selectedTx.billType === 'TAX BILL' ? 'text-blue-700' : 'text-emerald-700'
                  }
                >
                  {selectedTx.billType}
                </strong>
              </div>
            </div>

            {/* Financial Highlights */}
            <div className="grid grid-cols-3 gap-3 p-4 bg-blue-50/50 border border-blue-100 rounded-xl text-center">
              <div>
                <span className="text-xs text-gray-500 block">ราคาก่อน VAT</span>
                <strong className="text-sm sm:text-base font-mono font-bold text-gray-900">
                  {formatCurrency(selectedTx.price)}
                </strong>
              </div>
              <div>
                <span className="text-xs text-gray-500 block">VAT 7%</span>
                <strong className="text-sm sm:text-base font-mono font-bold text-emerald-700">
                  {formatCurrency(selectedTx.vat)}
                </strong>
              </div>
              <div>
                <span className="text-xs text-gray-500 block">ยอดรวมทั้งสิ้น</span>
                <strong className="text-sm sm:text-base font-mono font-bold text-[#0D47A1]">
                  {formatCurrency(selectedTx.totalAmount)}
                </strong>
              </div>
            </div>

            {/* Expense Categories Breakdown */}
            <div>
              <h4 className="text-xs font-bold text-gray-700 mb-2 uppercase tracking-wider">
                การจัดหมวดหมู่ค่าใช้จ่าย (Expense Categories - ก่อน VAT)
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                <div className="p-2.5 bg-gray-50 rounded-lg">
                  <span className="text-gray-500 text-[11px] block">วัสดุหน้างาน</span>
                  <span className="font-mono font-bold text-gray-900">
                    {formatCurrency(selectedTx.onSiteMaterials)}
                  </span>
                </div>
                <div className="p-2.5 bg-gray-50 rounded-lg">
                  <span className="text-gray-500 text-[11px] block">วัสดุสิ้นเปลือง</span>
                  <span className="font-mono font-bold text-gray-900">
                    {formatCurrency(selectedTx.consumables)}
                  </span>
                </div>
                <div className="p-2.5 bg-gray-50 rounded-lg">
                  <span className="text-gray-500 text-[11px] block">เครื่องมือ / อุปกรณ์</span>
                  <span className="font-mono font-bold text-gray-900">
                    {formatCurrency(selectedTx.toolsEquipment)}
                  </span>
                </div>
                <div className="p-2.5 bg-gray-50 rounded-lg">
                  <span className="text-gray-500 text-[11px] block">น้ำมัน / ทางด่วน</span>
                  <span className="font-mono font-bold text-gray-900">
                    {formatCurrency(selectedTx.fuelToll)}
                  </span>
                </div>
                <div className="p-2.5 bg-gray-50 rounded-lg">
                  <span className="text-gray-500 text-[11px] block">ค่าเช่า / บริการ</span>
                  <span className="font-mono font-bold text-gray-900">
                    {formatCurrency(selectedTx.rentalService)}
                  </span>
                </div>
                <div className="p-2.5 bg-gray-50 rounded-lg">
                  <span className="text-gray-500 text-[11px] block">เลี้ยงรับรอง</span>
                  <span className="font-mono font-bold text-gray-900">
                    {formatCurrency(selectedTx.entertainment)}
                  </span>
                </div>
                <div className="p-2.5 bg-gray-50 rounded-lg">
                  <span className="text-gray-500 text-[11px] block">เบ็ดเตล็ด</span>
                  <span className="font-mono font-bold text-gray-900">
                    {formatCurrency(selectedTx.generalExpenses)}
                  </span>
                </div>
                <div className="p-2.5 bg-gray-50 rounded-lg">
                  <span className="text-gray-500 text-[11px] block">ค่าแรง</span>
                  <span className="font-mono font-bold text-gray-900">
                    {formatCurrency(selectedTx.laborCost)}
                  </span>
                </div>
                <div className="p-2.5 bg-gray-50 rounded-lg">
                  <span className="text-gray-500 text-[11px] block">ภาษี (หัก ณ ที่จ่าย)</span>
                  <span className="font-mono font-bold text-gray-900">
                    {formatCurrency(selectedTx.taxExpense)}
                  </span>
                </div>
              </div>
            </div>

            {/* Description & Audit Footer */}
            {selectedTx.description && (
              <div className="text-xs bg-gray-50 p-3 rounded-lg">
                <span className="text-gray-400 block text-[10px]">รายละเอียดค่าใช้จ่าย:</span>
                <p className="text-gray-800 mt-0.5">{selectedTx.description}</p>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between text-[11px] text-gray-400 pt-2 border-t border-gray-100">
              <div>
                บันทึกโดย: <strong>{selectedTx.createdBy || 'Google Sheet'}</strong> ({selectedTx.createdAt || '-'})
              </div>
              {selectedTx.updatedAt && (
                <div>แก้ไขล่าสุด: {selectedTx.updatedAt}</div>
              )}
            </div>

            {/* Action Buttons */}
            <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
              {canEdit && (
                <button
                  type="button"
                  onClick={() => {
                    const tx = selectedTx;
                    setSelectedTx(null);
                    onEdit(tx);
                  }}
                  className="px-4 py-2 bg-blue-50 hover:bg-blue-100 text-[#1565C0] rounded-lg text-xs font-semibold cursor-pointer"
                >
                  แก้ไขรายการนี้
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelectedTx(null)}
                className="px-4 py-2 bg-[#1565C0] hover:bg-[#0D47A1] text-white rounded-lg text-xs font-semibold cursor-pointer"
              >
                ปิดหน้าต่าง
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
