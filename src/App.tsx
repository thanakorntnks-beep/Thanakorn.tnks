import React, { useState, useMemo } from 'react';
import {
  LayoutDashboard,
  FilePlus,
  Receipt,
  Briefcase,
  FileBarChart2,
  Database,
  ShieldAlert,
  Users as UsersIcon,
  Code2,
  Settings as SettingsIcon,
  LogOut,
  RefreshCw,
  Search,
  Eye,
  Trash2,
  Edit,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Download,
  Printer,
  Copy,
  Check
} from 'lucide-react';

import { AuthSession, AppUser } from './types/auth';
import { ExpenseTransaction, MasterData } from './types/expense';
import { ProjectMaster } from './types/project';
import { INITIAL_USERS } from './data/mockUsers';
import { INITIAL_PROJECTS } from './data/mockProjects';
import { INITIAL_MASTER_DATA, INITIAL_TRANSACTIONS } from './data/mockSummaryData';
import { GAS_FILES } from './gasCodeSnippets';

// Subcomponents
import { LoginView } from './components/LoginView';
import { UserManagement } from './components/UserManagement';
import { ProjectManagement } from './components/ProjectManagement';
import { NewExpenseForm } from './components/NewExpenseForm';
import { DashboardView } from './components/DashboardView';
import { ReportsView } from './components/ReportsView';
import { MasterDataView } from './components/MasterDataView';
import { DataQualityView } from './components/DataQualityView';

export default function App() {
  // Authentication State - Starts at Login Page as requested
  const [session, setSession] = useState<AuthSession | null>(null);

  // App Navigation
  const [activeTab, setActiveTab] = useState<string>('dashboard');

  // Database States
  const [users, setUsers] = useState<AppUser[]>(INITIAL_USERS);
  const [projects, setProjects] = useState<ProjectMaster[]>(INITIAL_PROJECTS);
  const [transactions, setTransactions] = useState<ExpenseTransaction[]>(INITIAL_TRANSACTIONS);
  const [masterData, setMasterData] = useState<MasterData>(INITIAL_MASTER_DATA);

  // Edit Expense State
  const [editExpenseItem, setEditExpenseItem] = useState<ExpenseTransaction | null>(null);

  // Toast State
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'warning' | 'info' } | null>(null);

  const showToast = (message: string, type: 'success' | 'error' | 'warning' | 'info' = 'info') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  // User Profile Dropdown state
  const [showProfileMenu, setShowProfileMenu] = useState(false);

  // Transactions list state
  const [txSearch, setTxSearch] = useState('');
  const [txPage, setTxPage] = useState(1);
  const [selectedTxDetail, setSelectedTxDetail] = useState<ExpenseTransaction | null>(null);

  const activeTxList = useMemo(() => {
    return transactions.filter((t) => {
      if (t.recordStatus === 'DELETED') return false;
      if (txSearch) {
        const q = txSearch.toLowerCase();
        return (
          t.documentNo.toLowerCase().includes(q) ||
          t.companyName.toLowerCase().includes(q) ||
          t.site.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [transactions, txSearch]);

  const pagedTx = useMemo(() => {
    return activeTxList.slice((txPage - 1) * 25, txPage * 25);
  }, [activeTxList, txPage]);

  // GAS Hub State
  const [selectedGasFile, setSelectedGasFile] = useState<string>('Code.gs');
  const [copiedFile, setCopiedFile] = useState<string | null>(null);

  const formatCurrency = (val: number) => {
    return '฿' + val.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  // Permission Checker
  const hasPermission = (permCode: string) => {
    if (!session) return false;
    if (session.user.role === 'ADMIN') return true;
    return session.user.permissions.includes(permCode);
  };

  // Handle Save Expense
  const handleSaveExpense = (txPayload: Partial<ExpenseTransaction>, isSaveAndNew: boolean) => {
    const nowStr = new Date().toLocaleString('th-TH');
    const username = session?.user.username || 'admin';
    if (editExpenseItem) {
      setTransactions((prev) =>
        prev.map((t) => (t.recordId === editExpenseItem.recordId ? { ...t, ...txPayload, updatedAt: nowStr, updatedBy: username } as ExpenseTransaction : t))
      );
      showToast(`อัปเดตรายการ ${txPayload.documentNo} สำเร็จ`, 'success');
      setEditExpenseItem(null);
      if (!isSaveAndNew) setActiveTab('transactions');
    } else {
      const nextNo = transactions.length + 1;
      const newTx: ExpenseTransaction = {
        rowNumber: 6 + transactions.length,
        recordId: `EXP-${(txPayload.date || '').replace(/-/g, '')}-${Math.floor(100000 + Math.random() * 900000)}`,
        no: nextNo,
        date: txPayload.date || '',
        dateThai: txPayload.dateThai || '',
        tin: txPayload.tin || '',
        documentNo: txPayload.documentNo || '',
        branch: txPayload.branch || 'สนญ.',
        companyName: txPayload.companyName || '',
        description: txPayload.description || '',
        price: txPayload.price || 0,
        vat: txPayload.vat || 0,
        pricePlusVat: txPayload.pricePlusVat || 0,
        site: txPayload.site || '',
        projectId: txPayload.projectId,
        categoryVatFlags: txPayload.categoryVatFlags,
        categoryRawInputs: txPayload.categoryRawInputs,
        onSiteMaterials: txPayload.onSiteMaterials || 0,
        consumables: txPayload.consumables || 0,
        toolsEquipment: txPayload.toolsEquipment || 0,
        fuelToll: txPayload.fuelToll || 0,
        rentalService: txPayload.rentalService || 0,
        entertainment: txPayload.entertainment || 0,
        generalExpenses: txPayload.generalExpenses || 0,
        laborCost: txPayload.laborCost || 0,
        taxExpense: txPayload.taxExpense || 0,
        billType: txPayload.billType || 'TAX BILL',
        totalAmount: txPayload.totalAmount || 0,
        difference: txPayload.difference || 0,
        discount: txPayload.discount || 0,
        validationStatus: txPayload.validationStatus || 'PASS',
        createdAt: nowStr,
        createdBy: username,
        updatedAt: nowStr,
        updatedBy: username,
        attachmentUrl: txPayload.attachmentUrl || '',
        recordStatus: 'ACTIVE'
      };

      setTransactions((prev) => [newTx, ...prev]);
      showToast(`บันทึกรายการสำเร็จ (เลขที่ ${nextNo})`, 'success');
      if (!isSaveAndNew) setActiveTab('transactions');
    }
  };

  // If not logged in, show Login Page
  if (!session) {
    return (
      <>
        {toast && (
          <div
            className={`fixed bottom-6 right-6 z-50 flex items-center gap-3 px-5 py-3 rounded-lg shadow-lg border text-sm font-medium transition-all ${
              toast.type === 'success'
                ? 'bg-white border-green-500 text-green-800 border-l-4'
                : toast.type === 'error'
                ? 'bg-white border-red-500 text-red-800 border-l-4'
                : toast.type === 'warning'
                ? 'bg-white border-amber-500 text-amber-800 border-l-4'
                : 'bg-white border-[#1565C0] text-[#1565C0] border-l-4'
            }`}
          >
            <span>{toast.message}</span>
          </div>
        )}
        <LoginView
          onLoginSuccess={(sess) => {
            setSession(sess);
            showToast(`ยินดีต้อนรับคุณ ${sess.user.fullName}`, 'success');
          }}
        />
      </>
    );
  }

  return (
    <div className="flex min-h-screen bg-[#F6F8FB] text-[#1F2937]">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 flex items-center gap-3 px-5 py-3 rounded-lg shadow-lg border text-sm font-medium transition-all ${
            toast.type === 'success'
              ? 'bg-white border-green-500 text-green-800 border-l-4'
              : toast.type === 'error'
              ? 'bg-white border-red-500 text-red-800 border-l-4'
              : toast.type === 'warning'
              ? 'bg-white border-amber-500 text-amber-800 border-l-4'
              : 'bg-white border-[#1565C0] text-[#1565C0] border-l-4'
          }`}
        >
          <span>{toast.message}</span>
        </div>
      )}

      {/* Main Sidebar Navigation */}
      <aside className="w-64 bg-[#0D47A1] text-white flex flex-col shrink-0 shadow-md">
        <div className="p-5 border-b border-white/10">
          <div className="flex items-center gap-2.5 font-semibold text-lg tracking-tight">
            <div className="w-8 h-8 rounded-lg bg-[#1565C0] flex items-center justify-center text-white shadow-inner font-bold text-base">
              ฿
            </div>
            <span>EXPENSE PRO</span>
          </div>
          <div className="text-xs text-white/70 mt-1 pl-10.5">ระบบควบคุมต้นทุน & ค่าใช้จ่าย</div>
        </div>

        <nav className="p-3 flex flex-col gap-1 flex-1">
          {hasPermission('VIEW_DASHBOARD') && (
            <button
              onClick={() => setActiveTab('dashboard')}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium text-left transition-colors ${
                activeTab === 'dashboard' ? 'bg-[#1565C0] text-white shadow-sm' : 'text-white/85 hover:bg-white/10'
              }`}
            >
              <LayoutDashboard className="w-4.5 h-4.5" />
              <span>แดชบอร์ดภาพรวม</span>
            </button>
          )}

          {hasPermission('CREATE_EXPENSE') && (
            <button
              onClick={() => { setEditExpenseItem(null); setActiveTab('new-expense'); }}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium text-left transition-colors ${
                activeTab === 'new-expense' ? 'bg-[#1565C0] text-white shadow-sm' : 'text-white/85 hover:bg-white/10'
              }`}
            >
              <FilePlus className="w-4.5 h-4.5" />
              <span>บันทึกค่าใช้จ่ายใหม่</span>
            </button>
          )}

          {hasPermission('VIEW_TRANSACTIONS') && (
            <button
              onClick={() => setActiveTab('transactions')}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium text-left transition-colors ${
                activeTab === 'transactions' ? 'bg-[#1565C0] text-white shadow-sm' : 'text-white/85 hover:bg-white/10'
              }`}
            >
              <Receipt className="w-4.5 h-4.5" />
              <span>รายการธุรกรรม (Summary)</span>
              <span className="ml-auto text-xs bg-white/20 px-2 py-0.5 rounded-full font-mono">
                {activeTxList.length}
              </span>
            </button>
          )}

          {hasPermission('VIEW_PROJECTS') && (
            <button
              onClick={() => setActiveTab('projects')}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium text-left transition-colors ${
                activeTab === 'projects' ? 'bg-[#1565C0] text-white shadow-sm' : 'text-white/85 hover:bg-white/10'
              }`}
            >
              <Briefcase className="w-4.5 h-4.5" />
              <span>โครงการ (Projects)</span>
            </button>
          )}

          {hasPermission('VIEW_REPORTS') && (
            <button
              onClick={() => setActiveTab('reports')}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium text-left transition-colors ${
                activeTab === 'reports' ? 'bg-[#1565C0] text-white shadow-sm' : 'text-white/85 hover:bg-white/10'
              }`}
            >
              <FileBarChart2 className="w-4.5 h-4.5" />
              <span>รายงานสรุปต้นทุน</span>
            </button>
          )}

          {hasPermission('MANAGE_MASTER_DATA') && (
            <button
              onClick={() => setActiveTab('master-data')}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium text-left transition-colors ${
                activeTab === 'master-data' ? 'bg-[#1565C0] text-white shadow-sm' : 'text-white/85 hover:bg-white/10'
              }`}
            >
              <Database className="w-4.5 h-4.5" />
              <span>ข้อมูลหลัก (DATA Master)</span>
            </button>
          )}

          {hasPermission('VIEW_DATA_QUALITY') && (
            <button
              onClick={() => setActiveTab('data-quality')}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium text-left transition-colors ${
                activeTab === 'data-quality' ? 'bg-[#1565C0] text-white shadow-sm' : 'text-white/85 hover:bg-white/10'
              }`}
            >
              <ShieldAlert className="w-4.5 h-4.5" />
              <span>ตรวจคุณภาพข้อมูล</span>
            </button>
          )}

          {hasPermission('MANAGE_USERS') && (
            <button
              onClick={() => setActiveTab('users')}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium text-left transition-colors ${
                activeTab === 'users' ? 'bg-[#1565C0] text-white shadow-sm' : 'text-white/85 hover:bg-white/10'
              }`}
            >
              <UsersIcon className="w-4.5 h-4.5 text-blue-200" />
              <span>จัดการผู้ใช้งาน & สิทธิ์</span>
            </button>
          )}

          <div className="my-2 border-t border-white/10" />

          <button
            onClick={() => setActiveTab('gas-code')}
            className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium text-left transition-colors ${
              activeTab === 'gas-code' ? 'bg-[#1565C0] text-white shadow-sm' : 'text-white/85 hover:bg-white/10'
            }`}
          >
            <Code2 className="w-4.5 h-4.5 text-blue-200" />
            <span>GAS Code & Deployment</span>
          </button>

          <button
            onClick={() => setActiveTab('settings')}
            className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium text-left transition-colors ${
              activeTab === 'settings' ? 'bg-[#1565C0] text-white shadow-sm' : 'text-white/85 hover:bg-white/10'
            }`}
          >
            <SettingsIcon className="w-4.5 h-4.5" />
            <span>ตั้งค่าระบบ</span>
          </button>
        </nav>

        <div className="p-4 border-t border-white/10 text-xs text-white/60">
          <div className="font-semibold text-white/80">Google Sheets Database</div>
          <div className="truncate">Sheets: Summary, DATA, PROJECTS, USERS</div>
        </div>
      </aside>

      {/* Main Wrapper */}
      <div className="flex-1 flex flex-col min-w-0 overflow-x-hidden">
        {/* Topbar Header */}
        <header className="h-16 bg-white border-b border-gray-200 flex items-center justify-between px-7 sticky top-0 z-20 shadow-xs">
          <h1 className="text-xl font-semibold text-[#0D47A1]">
            {activeTab === 'dashboard' && 'แดชบอร์ดภาพรวมค่าใช้จ่าย & โครงการ'}
            {activeTab === 'new-expense' && (editExpenseItem ? `แก้ไขรายการค่าใช้จ่าย: ${editExpenseItem.documentNo}` : 'บันทึกรายการค่าใช้จ่ายใหม่')}
            {activeTab === 'transactions' && 'รายการธุรกรรมทั้งหมด (Summary Database)'}
            {activeTab === 'projects' && 'การบริหารต้นทุนโครงการ (Project Cost Management)'}
            {activeTab === 'reports' && 'รายงานวิเคราะห์และสรุปยอดบัญชี'}
            {activeTab === 'master-data' && 'จัดการข้อมูลหลัก (DATA Master)'}
            {activeTab === 'data-quality' && 'ตรวจสอบความสมบูรณ์และมาตรฐานข้อมูลบัญชี'}
            {activeTab === 'users' && 'จัดการผู้ใช้งานและสิทธิ์เข้าถึง (User Management)'}
            {activeTab === 'gas-code' && 'Google Apps Script Source Code & คู่มือติดตั้ง'}
            {activeTab === 'settings' && 'การตั้งค่าระบบและการเชื่อมโยง Google Sheets'}
          </h1>

          <div className="flex items-center gap-4 relative">
            <div
              onClick={() => setShowProfileMenu(!showProfileMenu)}
              className="flex items-center gap-2 bg-[#F6F8FB] hover:bg-gray-100 cursor-pointer px-3.5 py-1.5 rounded-full border border-gray-200 text-xs text-gray-700 transition-colors"
            >
              <div className="w-6 h-6 rounded-full bg-[#1565C0] text-white flex items-center justify-center font-bold text-xs">
                {session.user.fullName.charAt(0)}
              </div>
              <span className="font-semibold">{session.user.fullName}</span>
              <span className="bg-[#EAF3FF] text-[#1565C0] font-bold px-2 py-0.5 rounded text-[10px]">
                {session.user.role}
              </span>
            </div>

            {/* Profile Dropdown */}
            {showProfileMenu && (
              <div className="absolute right-0 top-12 w-48 bg-white rounded-xl shadow-lg border border-gray-100 py-2 z-30 text-xs">
                <div className="px-4 py-2 border-b border-gray-100">
                  <div className="font-bold text-gray-800">{session.user.fullName}</div>
                  <div className="text-gray-400 font-mono text-[10px]">@{session.user.username}</div>
                </div>
                <button
                  onClick={() => { setShowProfileMenu(false); showToast('ฟังก์ชันเปลี่ยนรหัสผ่าน', 'info'); }}
                  className="w-full text-left px-4 py-2 hover:bg-gray-50 text-gray-700"
                >
                  เปลี่ยนรหัสผ่าน
                </button>
                <button
                  onClick={() => { setSession(null); setShowProfileMenu(false); showToast('ออกจากระบบเรียบร้อย', 'info'); }}
                  className="w-full text-left px-4 py-2 hover:bg-red-50 text-red-600 font-semibold flex items-center gap-2 border-t border-gray-100"
                >
                  <LogOut className="w-3.5 h-3.5" /> ออกจากระบบ
                </button>
              </div>
            )}
          </div>
        </header>

        {/* Content Body */}
        <div className="p-7 flex-1">
          {/* TAB 1: DASHBOARD */}
          {activeTab === 'dashboard' && (
            <DashboardView
              transactions={transactions}
              projects={projects}
              onSelectProject={(pId) => { setActiveTab('projects'); }}
            />
          )}

          {/* TAB 2: NEW EXPENSE FORM */}
          {activeTab === 'new-expense' && (
            <NewExpenseForm
              masterData={masterData}
              projects={projects}
              transactions={transactions}
              editRecord={editExpenseItem}
              onSave={handleSaveExpense}
              onCancelEdit={() => { setEditExpenseItem(null); setActiveTab('transactions'); }}
              showToast={showToast}
              canEditVat={hasPermission('EDIT_VAT')}
              canOverrideValidation={hasPermission('VALIDATION_OVERRIDE')}
              onAddVendor={(v) => {
                setMasterData((prev) => ({
                  ...prev,
                  vendors: [...prev.vendors, v]
                }));
              }}
            />
          )}

          {/* TAB 3: TRANSACTIONS TABLE */}
          {activeTab === 'transactions' && (
            <div className="space-y-4">
              <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-2xs flex justify-between items-center gap-4">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 absolute left-3 top-3 text-gray-400" />
                  <input
                    type="text"
                    value={txSearch}
                    onChange={(e) => setTxSearch(e.target.value)}
                    placeholder="ค้นหาเลขที่เอกสาร, ผู้ขาย, ไซต์งาน หรือคำอธิบาย..."
                    className="w-full h-10 pl-9 pr-3 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-[#1565C0]"
                  />
                </div>
                <span className="text-xs text-gray-500 font-mono">พบ {activeTxList.length} รายการ</span>
              </div>

              <div className="bg-white rounded-xl border border-gray-200 shadow-2xs overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-[#F8FAFC] text-gray-500 font-medium border-b border-gray-200 text-xs">
                      <tr>
                        <th className="px-4 py-3">ลำดับ</th>
                        <th className="px-4 py-3">วันที่</th>
                        <th className="px-4 py-3">เลขที่เอกสาร</th>
                        <th className="px-4 py-3">ผู้ขาย</th>
                        <th className="px-4 py-3">โครงการ / ไซต์</th>
                        <th className="px-4 py-3 text-right">ยอดก่อน VAT</th>
                        <th className="px-4 py-3 text-right">VAT 7%</th>
                        <th className="px-4 py-3 text-right">ยอดรวมทั้งสิ้น</th>
                        <th className="px-4 py-3 text-center">สถานะ</th>
                        <th className="px-4 py-3 text-center">จัดการ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      {pagedTx.map((tx) => (
                        <tr key={tx.recordId} className="hover:bg-gray-50">
                          <td className="px-4 py-3 font-mono text-gray-500">{tx.no}</td>
                          <td className="px-4 py-3 text-gray-700 whitespace-nowrap">{tx.dateThai}</td>
                          <td className="px-4 py-3 font-semibold text-gray-900">{tx.documentNo}</td>
                          <td className="px-4 py-3">{tx.companyName}</td>
                          <td className="px-4 py-3 text-xs text-gray-600">{tx.site}</td>
                          <td className="px-4 py-3 text-right font-mono">{formatCurrency(tx.price)}</td>
                          <td className="px-4 py-3 text-right font-mono text-gray-600">{formatCurrency(tx.vat)}</td>
                          <td className="px-4 py-3 text-right font-mono font-bold text-[#0D47A1]">{formatCurrency(tx.totalAmount)}</td>
                          <td className="px-4 py-3 text-center">
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              tx.validationStatus === 'PASS' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                            }`}>
                              {tx.validationStatus}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-center whitespace-nowrap">
                            <div className="flex items-center justify-center gap-1.5">
                              <button onClick={() => setSelectedTxDetail(tx)} className="p-1 hover:bg-gray-200 rounded">
                                <Eye className="w-4 h-4 text-gray-600" />
                              </button>
                              {hasPermission('EDIT_EXPENSE') && (
                                <button onClick={() => { setEditExpenseItem(tx); setActiveTab('new-expense'); }} className="p-1 hover:bg-blue-100 rounded">
                                  <Edit className="w-4 h-4 text-[#1565C0]" />
                                </button>
                              )}
                              {hasPermission('DELETE_EXPENSE') && (
                                <button
                                  onClick={() => {
                                    if (window.confirm(`ยืนยันลบเอกสาร ${tx.documentNo}?`)) {
                                      setTransactions((prev) => prev.map((t) => t.recordId === tx.recordId ? { ...t, recordStatus: 'DELETED' } : t));
                                      showToast('ลบรายการสำเร็จ (Soft Delete)', 'success');
                                    }
                                  }}
                                  className="p-1 hover:bg-red-100 rounded"
                                >
                                  <Trash2 className="w-4 h-4 text-red-600" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: PROJECTS MANAGEMENT */}
          {activeTab === 'projects' && (
            <ProjectManagement
              projects={projects}
              transactions={transactions}
              onCreateProject={(p) => setProjects((prev) => [p, ...prev])}
              onUpdateProject={(p) => setProjects((prev) => prev.map((item) => item.projectId === p.projectId ? p : item))}
              onMapLegacySite={(site, pId) => {
                setTransactions((prev) => prev.map((t) => t.site === site ? { ...t, projectId: pId } : t));
                showToast(`เชื่อมโยงไซต์ ${site} เข้ากับโครงการเรียบร้อย`, 'success');
              }}
              showToast={showToast}
              canCreateProject={hasPermission('CREATE_PROJECT')}
              canEditProject={hasPermission('EDIT_PROJECT')}
              canViewCost={hasPermission('VIEW_PROJECT_COST')}
            />
          )}

          {/* TAB 5: USER MANAGEMENT */}
          {activeTab === 'users' && (
            <UserManagement
              users={users}
              onUpdateUser={(updated) => {
                setUsers((prev) => prev.map((u) => (u.userId === updated.userId ? updated : u)));
                if (session?.user.userId === updated.userId) {
                  setSession((prev) =>
                    prev
                      ? {
                          ...prev,
                          user: {
                            ...prev.user,
                            username: updated.username,
                            fullName: updated.fullName,
                            email: updated.email,
                            role: updated.role,
                            permissions: updated.effectivePermissions
                          }
                        }
                      : null
                  );
                }
              }}
              onCreateUser={(newU) => setUsers((prev) => [...prev, newU])}
              onResetPassword={(uId, newPw) => showToast(`รีเซ็ตรหัสผ่านของผู้ใช้เรียบร้อย`, 'success')}
              onDeleteUser={(uId) => {
                if (session?.user.userId === uId) {
                  return showToast('ไม่สามารถลบบัญชีผู้ใช้ที่กำลังเข้าสู่ระบบอยู่ได้', 'error');
                }
                setUsers((prev) => prev.filter((u) => u.userId !== uId));
                showToast('ลบผู้ใช้งานเรียบร้อยแล้ว', 'success');
              }}
              showToast={showToast}
            />
          )}

          {/* TAB 6: GAS CODE HUB */}
          {activeTab === 'gas-code' && (
            <div className="space-y-6">
              <div className="bg-[#EAF3FF] border border-blue-200 rounded-xl p-6 text-sm text-[#0D47A1] space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-base flex items-center gap-2">
                    <Code2 className="w-5 h-5 text-[#1565C0]" />
                    <span>Google Apps Script Production Source Code Hub & คู่มือติดตั้งจริง</span>
                  </h3>
                  <span className="text-xs bg-emerald-100 text-emerald-800 font-semibold px-2.5 py-1 rounded-full">
                    พร้อมใช้งานจริง 100%
                  </span>
                </div>
                <p className="text-xs text-blue-900 leading-relaxed">
                  โค้ดด้านล่างนี้เป็น Source Code ฉบับสมบูรณ์สำหรับ Deploy ขึ้น Google Sheet เปล่า โดยที่คุณ<strong>ไม่ต้องสร้างชีตหรือคอลัมน์เองเลยแม้แต่ช่องเดียว</strong> ระบบจะเนรมิตตารางทั้ง 33 คอลัมน์ และฐานข้อมูลที่เกี่ยวข้องให้อัตโนมัติ
                </p>

                {/* Step-by-step Setup Manual */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3 pt-2 border-t border-blue-200/80 text-xs">
                  <div className="bg-white p-3.5 rounded-lg border border-blue-100 shadow-2xs">
                    <span className="font-bold text-[#1565C0] block mb-1">ขั้นตอนที่ 1: สร้าง Sheet เปล่า</span>
                    <p className="text-gray-600 text-[11px] leading-relaxed">
                      สร้าง Google Sheet เปล่าใหม่ 1 ไฟล์ (ปล่อยไว้เป็นแผ่นงานเปล่า ไม่ต้องพิมพ์หัวคอลัมน์ใดๆ)
                    </p>
                  </div>
                  <div className="bg-white p-3.5 rounded-lg border border-blue-100 shadow-2xs">
                    <span className="font-bold text-[#1565C0] block mb-1">ขั้นตอนที่ 2: วางโค้ด 12 ไฟล์</span>
                    <p className="text-gray-600 text-[11px] leading-relaxed">
                      ไปที่ <strong>ส่วนขยาย (Extensions) &gt; Apps Script</strong> แล้วสร้างไฟล์ตามรายชื่อด้านล่าง คัดลอกโค้ดไปวางให้ครบ
                    </p>
                  </div>
                  <div className="bg-white p-3.5 rounded-lg border border-blue-100 shadow-2xs">
                    <span className="font-bold text-[#1565C0] block mb-1">ขั้นตอนที่ 3: กดเรียกใช้ 1 ครั้ง</span>
                    <p className="text-gray-600 text-[11px] leading-relaxed">
                      เลือกฟังก์ชัน <code className="bg-blue-50 px-1 py-0.5 rounded text-[#0D47A1] font-mono font-bold">initializeSystem</code> แล้วกด <strong>เรียกใช้ (Run)</strong> เพื่อสร้างชีต Summary (33 คอลัมน์) อัตโนมัติ
                    </p>
                  </div>
                  <div className="bg-white p-3.5 rounded-lg border border-blue-100 shadow-2xs">
                    <span className="font-bold text-[#1565C0] block mb-1">ขั้นตอนที่ 4: เผยแพร่ Web App</span>
                    <p className="text-gray-600 text-[11px] leading-relaxed">
                      กด <strong>ทำให้ใช้งานได้ (Deploy) &gt; รายการใหม่ (New deployment)</strong> เลือก Web App (ทุกคนเข้าถึงได้) ล็อกอินเริ่มต้น: <code className="font-mono font-bold">admin</code> / <code className="font-mono font-bold">Admin@1234</code>
                    </p>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-xl border border-gray-200 shadow-2xs overflow-hidden flex flex-col md:flex-row min-h-[580px]">
                <div className="w-full md:w-64 border-r border-gray-200 bg-[#F8FAFC] p-3 space-y-1">
                  <div className="text-[11px] font-bold text-gray-400 uppercase tracking-wider px-3 py-2">
                    Files ({GAS_FILES.length})
                  </div>
                  {GAS_FILES.map((file) => (
                    <button
                      key={file.name}
                      onClick={() => setSelectedGasFile(file.name)}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-left transition-colors ${
                        selectedGasFile === file.name ? 'bg-[#1565C0] text-white' : 'text-gray-700 hover:bg-gray-200'
                      }`}
                    >
                      <span className="font-mono">{file.name}</span>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded font-mono ${selectedGasFile === file.name ? 'bg-white/20 text-white' : 'bg-gray-200 text-gray-600'}`}>
                        {file.type}
                      </span>
                    </button>
                  ))}
                </div>

                {(() => {
                  const curr = GAS_FILES.find((f) => f.name === selectedGasFile) || GAS_FILES[0];
                  return (
                    <div className="flex-1 flex flex-col bg-slate-900 text-slate-100">
                      <div className="flex items-center justify-between px-5 py-3 border-b border-slate-800 bg-slate-950">
                        <div>
                          <span className="font-mono text-sm font-semibold text-blue-400">{curr.name}</span>
                          <span className="text-xs text-slate-400 ml-3">{curr.description}</span>
                        </div>
                        <button
                          onClick={() => {
                            navigator.clipboard.writeText(curr.content);
                            setCopiedFile(curr.name);
                            showToast(`คัดลอก ${curr.name} สำเร็จ`, 'success');
                            setTimeout(() => setCopiedFile(null), 2000);
                          }}
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-md text-xs font-medium"
                        >
                          {copiedFile === curr.name ? <Check className="w-3.5 h-3.5 text-green-400" /> : <Copy className="w-3.5 h-3.5" />}
                          <span>{copiedFile === curr.name ? 'คัดลอกแล้ว' : 'คัดลอกโค้ด'}</span>
                        </button>
                      </div>
                      <div className="p-5 flex-1 overflow-auto font-mono text-xs leading-relaxed text-slate-300">
                        <pre>{curr.content}</pre>
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>
          )}

          {/* TAB 7: SETTINGS & OTHER TABS */}
          {activeTab === 'settings' && (
            <div className="bg-white rounded-xl border border-gray-200 shadow-2xs p-6 space-y-4 max-w-2xl">
              <h3 className="text-base font-semibold text-[#0D47A1]">การตั้งค่าระบบ (Settings)</h3>
              <div className="p-4 bg-gray-50 rounded-lg space-y-2 text-xs text-gray-700">
                <div>อัตราภาษีมูลค่าเพิ่มเริ่มต้น: <strong>7%</strong></div>
                <div>เกณฑ์ความคลาดเคลื่อนทางบัญชี (Tolerance): <strong>0.03 บาท</strong></div>
                <div>การคำนวณต้นทุนโครงการ: <strong>เปรียบเทียบจากยอดก่อน VAT (Net Amount)</strong></div>
              </div>
            </div>
          )}

          {activeTab === 'reports' && (
            <ReportsView
              transactions={transactions}
              projects={projects}
              masterData={masterData}
              showToast={showToast}
            />
          )}

          {activeTab === 'master-data' && (
            <MasterDataView
              masterData={masterData}
              projects={projects}
              transactions={transactions}
              onUpdateMasterData={setMasterData}
              onUpdateProject={(updatedProject) =>
                setProjects((prev) => prev.map((item) => (item.projectId === updatedProject.projectId ? updatedProject : item)))
              }
              onCreateProject={(newProject) => setProjects((prev) => [newProject, ...prev])}
              onDeleteProject={(pId) => setProjects((prev) => prev.filter((item) => item.projectId !== pId))}
              showToast={showToast}
            />
          )}

          {activeTab === 'data-quality' && (
            <DataQualityView
              transactions={transactions}
              onSelectEditExpense={(tx) => {
                setEditExpenseItem(tx);
                setActiveTab('new-expense');
                showToast(`เปิดแก้ไขรายการ #${tx.no} (${tx.documentNo}) เรียบร้อย`, 'info');
              }}
              showToast={showToast}
            />
          )}
        </div>
      </div>

      {/* Transaction Detail View Modal */}
      {selectedTxDetail && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-lg w-full p-6 space-y-4">
            <div className="flex justify-between items-center border-b border-gray-100 pb-3">
              <h3 className="text-base font-bold text-[#0D47A1]">รายละเอียดเอกสาร: {selectedTxDetail.documentNo}</h3>
              <button onClick={() => setSelectedTxDetail(null)} className="text-gray-400 hover:text-gray-600">✕</button>
            </div>
            <div className="space-y-2 text-xs">
              <div>วันที่: <strong>{selectedTxDetail.dateThai}</strong></div>
              <div>ผู้ขาย: <strong>{selectedTxDetail.companyName}</strong> (TIN: {selectedTxDetail.tin || '-'})</div>
              <div>โครงการ: <strong>{selectedTxDetail.site}</strong></div>
              <div>ยอดก่อน VAT: <strong>{formatCurrency(selectedTxDetail.price)}</strong></div>
              <div>VAT 7%: <strong>{formatCurrency(selectedTxDetail.vat)}</strong></div>
              <div>ยอดรวมทั้งสิ้น: <strong className="text-base text-[#0D47A1]">{formatCurrency(selectedTxDetail.totalAmount)}</strong></div>
            </div>
            <div className="flex justify-end pt-3 border-t border-gray-100">
              <button onClick={() => setSelectedTxDetail(null)} className="px-4 py-2 bg-[#1565C0] text-white rounded-lg text-xs font-semibold">ปิด</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
