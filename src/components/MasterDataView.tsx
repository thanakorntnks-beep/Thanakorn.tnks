import React, { useState, useMemo } from 'react';
import {
  Database,
  Building,
  MapPin,
  Plus,
  Search,
  Trash2,
  Edit,
  DollarSign,
  Briefcase,
  Layers,
  Calendar,
  User,
  CheckCircle2,
  AlertCircle,
  GitBranch
} from 'lucide-react';
import { MasterData, MasterVendor, MasterBranch, ExpenseTransaction } from '../types/expense';
import { ProjectMaster, ProjectStatus } from '../types/project';

interface MasterDataViewProps {
  masterData: MasterData;
  projects: ProjectMaster[];
  transactions: ExpenseTransaction[];
  onUpdateMasterData: (newData: MasterData) => void;
  onUpdateProject: (updatedProject: ProjectMaster) => void;
  onCreateProject: (newProject: ProjectMaster) => void;
  onDeleteProject?: (projectId: string) => void;
  showToast: (msg: string, type: 'success' | 'error' | 'warning' | 'info') => void;
}

export const MasterDataView: React.FC<MasterDataViewProps> = ({
  masterData,
  projects,
  transactions,
  onUpdateMasterData,
  onUpdateProject,
  onCreateProject,
  onDeleteProject,
  showToast
}) => {
  const [activeTab, setActiveTab] = useState<'vendors' | 'projects' | 'branches'>('projects');
  const [search, setSearch] = useState('');

  // Modal State for Add/Edit Vendor
  const [isVendorModalOpen, setIsVendorModalOpen] = useState(false);
  const [editingVendorIndex, setEditingVendorIndex] = useState<number | null>(null);
  const [vendorName, setVendorName] = useState('');
  const [vendorTin, setVendorTin] = useState('');

  // Modal State for Add/Edit Project
  const [isProjectModalOpen, setIsProjectModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<ProjectMaster | null>(null);

  // Quick Add Site Modal State
  const [isQuickSiteModalOpen, setIsQuickSiteModalOpen] = useState(false);
  const [quickSiteName, setQuickSiteName] = useState('');

  // Modal State for Add/Edit Branch
  const [isBranchModalOpen, setIsBranchModalOpen] = useState(false);
  const [editingBranchIndex, setEditingBranchIndex] = useState<number | null>(null);
  const [branchCode, setBranchCode] = useState('');
  const [branchName, setBranchName] = useState('');
  const [branchNotes, setBranchNotes] = useState('');

  // Project Form States
  const [prjCode, setPrjCode] = useState('');
  const [prjName, setPrjName] = useState('');
  const [prjCustomer, setPrjCustomer] = useState('');
  const [prjValue, setPrjValue] = useState<number | ''>('');
  const [prjStartDate, setPrjStartDate] = useState('');
  const [prjEndDate, setPrjEndDate] = useState('');
  const [prjManager, setPrjManager] = useState('');
  const [prjStatus, setPrjStatus] = useState<ProjectStatus>('ACTIVE');
  const [prjDesc, setPrjDesc] = useState('');

  // Vendor statistics
  const vendorStats = useMemo(() => {
    const stats: Record<string, { count: number; totalAmount: number }> = {};
    transactions.forEach((tx) => {
      if (tx.recordStatus === 'DELETED') return;
      const key = tx.companyName;
      if (!stats[key]) stats[key] = { count: 0, totalAmount: 0 };
      stats[key].count += 1;
      stats[key].totalAmount += tx.totalAmount || tx.pricePlusVat;
    });
    return stats;
  }, [transactions]);

  // Project cost statistics
  const projectStats = useMemo(() => {
    const costMap: Record<string, { net: number; count: number }> = {};
    transactions.forEach((tx) => {
      if (tx.recordStatus === 'DELETED') return;
      const key = tx.projectId || tx.site;
      if (!costMap[key]) costMap[key] = { net: 0, count: 0 };
      costMap[key].net += tx.price;
      costMap[key].count += 1;
    });

    return projects.map((p) => {
      const agg = costMap[p.projectId] || costMap[p.projectName] || { net: 0, count: 0 };
      const actual = Math.round((agg.net + Number.EPSILON) * 100) / 100;
      const remaining = Math.round((p.projectValue - actual + Number.EPSILON) * 100) / 100;
      const pct = p.projectValue > 0 ? (actual / p.projectValue) * 100 : 0;
      return {
        ...p,
        actualExpense: actual,
        remainingValue: remaining,
        costPct: pct,
        docCount: agg.count
      };
    });
  }, [projects, transactions]);

  // Filtered Vendors
  const filteredVendors = useMemo(() => {
    return masterData.vendors.filter((v) => {
      const q = search.toLowerCase();
      return v.companyName.toLowerCase().includes(q) || v.taxId.includes(q);
    });
  }, [masterData.vendors, search]);

  // Filtered Projects
  const filteredProjects = useMemo(() => {
    return projectStats.filter((p) => {
      const q = search.toLowerCase();
      const cust = (p.customer || p.customerName || '').toLowerCase();
      return (
        p.projectCode.toLowerCase().includes(q) ||
        p.projectName.toLowerCase().includes(q) ||
        cust.includes(q)
      );
    });
  }, [projectStats, search]);

  // Filtered Branches
  const filteredBranches = useMemo(() => {
    const list: MasterBranch[] =
      masterData.branchList && masterData.branchList.length > 0
        ? masterData.branchList
        : masterData.branches.map((b, idx) => ({
            branchId: `BR-${idx + 1}`,
            branchCode: b === 'สำนักงานใหญ่' || b === 'สนญ.' ? '00000' : ('0000' + (idx + 1)).slice(-5),
            branchName: b,
            notes: ''
          }));

    return list.filter((b) => {
      const q = search.toLowerCase();
      return b.branchName.toLowerCase().includes(q) || b.branchCode.toLowerCase().includes(q);
    });
  }, [masterData.branches, masterData.branchList, search]);

  const formatCurrency = (val: number) => {
    return '฿' + val.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  // Branch Handlers
  const handleOpenAddBranch = () => {
    setEditingBranchIndex(null);
    setBranchCode(('0000' + masterData.branches.length).slice(-5));
    setBranchName('');
    setBranchNotes('');
    setIsBranchModalOpen(true);
  };

  const handleOpenEditBranch = (index: number) => {
    setEditingBranchIndex(index);
    const b = masterData.branchList?.[index];
    if (b) {
      setBranchCode(b.branchCode);
      setBranchName(b.branchName);
      setBranchNotes(b.notes || '');
    } else {
      const name = masterData.branches[index] || '';
      setBranchCode(name === 'สำนักงานใหญ่' || name === 'สนญ.' ? '00000' : ('0000' + (index + 1)).slice(-5));
      setBranchName(name);
      setBranchNotes('');
    }
    setIsBranchModalOpen(true);
  };

  const handleSaveBranch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!branchName.trim()) return showToast('กรุณาระบุชื่อสาขา', 'warning');

    const cleanName = branchName.trim();
    const cleanCode = branchCode.trim() || '00000';
    const cleanBranch: MasterBranch = {
      branchId: `BR-${Date.now()}`,
      branchCode: cleanCode,
      branchName: cleanName,
      notes: branchNotes.trim()
    };

    let updatedList = [...(masterData.branchList || [])];
    let updatedNames = [...(masterData.branches || [])];

    if (editingBranchIndex !== null) {
      updatedList[editingBranchIndex] = cleanBranch;
      updatedNames[editingBranchIndex] = cleanName;
      showToast(`แก้ไขข้อมูลสาขา "${cleanName}" เรียบร้อย`, 'success');
    } else {
      if (updatedNames.includes(cleanName)) {
        return showToast('มีชื่อสาขานี้อยู่ในระบบแล้ว', 'warning');
      }
      updatedList.push(cleanBranch);
      updatedNames.push(cleanName);
      showToast(`เพิ่มสาขา "${cleanName}" เรียบร้อย`, 'success');
    }

    onUpdateMasterData({
      ...masterData,
      branches: updatedNames,
      branchList: updatedList
    });
    setIsBranchModalOpen(false);
  };

  const handleDeleteBranch = (index: number) => {
    const name = masterData.branches[index];
    if (confirm(`ยืนยันการลบสาขา "${name}"?`)) {
      const updatedNames = masterData.branches.filter((_, i) => i !== index);
      const updatedList = (masterData.branchList || []).filter((_, i) => i !== index);
      onUpdateMasterData({
        ...masterData,
        branches: updatedNames,
        branchList: updatedList
      });
      showToast('ลบข้อมูลสาขาสำเร็จ', 'info');
    }
  };

  // Vendor Handlers
  const handleOpenAddVendor = () => {
    setEditingVendorIndex(null);
    setVendorName('');
    setVendorTin('');
    setIsVendorModalOpen(true);
  };

  const handleOpenEditVendor = (index: number) => {
    setEditingVendorIndex(index);
    setVendorName(masterData.vendors[index].companyName);
    setVendorTin(masterData.vendors[index].taxId);
    setIsVendorModalOpen(true);
  };

  const handleSaveVendor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!vendorName.trim()) return showToast('กรุณากรอกชื่อบริษัท / ผู้ขาย', 'warning');

    const updatedVendors = [...masterData.vendors];
    if (editingVendorIndex !== null) {
      updatedVendors[editingVendorIndex] = {
        companyName: vendorName.trim(),
        taxId: vendorTin.trim()
      };
      showToast(`แก้ไขข้อมูลผู้ขาย "${vendorName}" สำเร็จ`, 'success');
    } else {
      if (updatedVendors.some((v) => v.companyName.toLowerCase() === vendorName.trim().toLowerCase())) {
        return showToast('มีชื่อผู้ขายนี้ในระบบแล้ว', 'error');
      }
      updatedVendors.push({
        companyName: vendorName.trim(),
        taxId: vendorTin.trim()
      });
      showToast(`เพิ่มผู้ขาย "${vendorName}" สำเร็จ`, 'success');
    }

    onUpdateMasterData({ ...masterData, vendors: updatedVendors });
    setIsVendorModalOpen(false);
  };

  const handleDeleteVendor = (index: number) => {
    const target = masterData.vendors[index];
    const count = vendorStats[target.companyName]?.count || 0;
    if (count > 0) {
      return showToast(`ไม่สามารถลบ "${target.companyName}" ได้เนื่องจากมีประวัติธุรกรรม ${count} รายการ`, 'error');
    }
    if (confirm(`ยืนยันการลบผู้ขาย "${target.companyName}"?`)) {
      const updated = masterData.vendors.filter((_, i) => i !== index);
      onUpdateMasterData({ ...masterData, vendors: updated });
      showToast('ลบข้อมูลผู้ขายสำเร็จ', 'info');
    }
  };

  // Project Handlers
  const handleOpenAddProject = () => {
    setEditingProject(null);
    const nextNum = projects.length + 1;
    setPrjCode(`PRJ-${('0000' + nextNum).slice(-5)}`);
    setPrjName('');
    setPrjCustomer('');
    setPrjValue('');
    setPrjStartDate(new Date().toISOString().split('T')[0]);
    setPrjEndDate('');
    setPrjManager('');
    setPrjStatus('ACTIVE');
    setPrjDesc('');
    setIsProjectModalOpen(true);
  };

  const handleOpenEditProject = (p: ProjectMaster) => {
    setEditingProject(p);
    setPrjCode(p.projectCode);
    setPrjName(p.projectName);
    setPrjCustomer(p.customer || p.customerName || '');
    setPrjValue(p.projectValue);
    setPrjStartDate(p.startDate);
    setPrjEndDate(p.endDate);
    setPrjManager(p.projectManager);
    setPrjStatus(p.projectStatus);
    setPrjDesc(p.description || '');
    setIsProjectModalOpen(true);
  };

  const handleSaveProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prjCode.trim()) return showToast('กรุณาระบุรหัสโครงการ', 'warning');
    if (!prjName.trim()) return showToast('กรุณาระบุชื่อโครงการ / ไซต์งาน', 'warning');
    const numValue = typeof prjValue === 'number' ? prjValue : 0;
    if (numValue < 0) return showToast('มูลค่าโครงการต้องไม่ติดลบ', 'warning');

    if (editingProject) {
      const updated: ProjectMaster = {
        ...editingProject,
        projectCode: prjCode.trim(),
        projectName: prjName.trim(),
        customer: prjCustomer.trim(),
        customerName: prjCustomer.trim(),
        projectValue: numValue,
        contractValue: numValue,
        startDate: prjStartDate,
        endDate: prjEndDate,
        projectManager: prjManager.trim(),
        projectStatus: prjStatus,
        description: prjDesc.trim(),
        updatedAt: new Date().toLocaleString('th-TH')
      };
      onUpdateProject(updated);

      // Sync site name in masterData.sites if changed
      if (editingProject.projectName !== prjName.trim()) {
        const newSites = masterData.sites.map((s) => (s === editingProject.projectName ? prjName.trim() : s));
        if (!newSites.includes(prjName.trim())) newSites.push(prjName.trim());
        onUpdateMasterData({ ...masterData, sites: newSites });
      }

      showToast(`แก้ไขข้อมูลโครงการ "${updated.projectName}" สำเร็จ`, 'success');
    } else {
      const newPrj: ProjectMaster = {
        projectId: `PRJ-${('0000' + (projects.length + 1)).slice(-5)}`,
        projectCode: prjCode.trim(),
        projectName: prjName.trim(),
        customer: prjCustomer.trim(),
        customerName: prjCustomer.trim(),
        projectValue: numValue,
        contractValue: numValue,
        startDate: prjStartDate,
        endDate: prjEndDate,
        projectManager: prjManager.trim(),
        projectStatus: prjStatus,
        description: prjDesc.trim(),
        createdAt: new Date().toLocaleString('th-TH'),
        updatedAt: new Date().toLocaleString('th-TH')
      };
      onCreateProject(newPrj);

      // Add to masterData.sites if not present
      if (!masterData.sites.includes(newPrj.projectName)) {
        onUpdateMasterData({ ...masterData, sites: [...masterData.sites, newPrj.projectName] });
      }

      showToast(`สร้างโครงการ "${newPrj.projectName}" สำเร็จ`, 'success');
    }

    setIsProjectModalOpen(false);
  };

  const handleDeleteProject = (p: ProjectMaster) => {
    const hasTxs = transactions.some(
      (tx) => tx.recordStatus !== 'DELETED' && (tx.projectId === p.projectId || tx.site === p.projectName)
    );
    if (hasTxs) {
      return showToast(`ไม่สามารถลบ "${p.projectName}" ได้เนื่องจากมีบิลค่าใช้จ่ายบันทึกอยู่`, 'error');
    }

    if (confirm(`ยืนยันการลบโครงการ "${p.projectName}" (${p.projectCode})?`)) {
      if (onDeleteProject) {
        onDeleteProject(p.projectId);
      }
      const newSites = masterData.sites.filter((s) => s !== p.projectName);
      onUpdateMasterData({ ...masterData, sites: newSites });
      showToast('ลบโครงการเรียบร้อย', 'info');
    }
  };

  const handleSaveQuickSite = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = quickSiteName.trim();
    if (!clean) return showToast('กรุณากรอกชื่อไซต์งาน', 'warning');
    if (masterData.sites.includes(clean)) {
      return showToast('มีชื่อไซต์งานนี้ในระบบแล้ว', 'warning');
    }

    const nextNum = projects.length + 1;
    const newPrj: ProjectMaster = {
      projectId: `PRJ-${('0000' + nextNum).slice(-5)}`,
      projectCode: `PRJ-${('0000' + nextNum).slice(-5)}`,
      projectName: clean,
      customer: 'ลูกค้าทั่วไป / ภายใน',
      customerName: 'ลูกค้าทั่วไป / ภายใน',
      projectValue: 0,
      contractValue: 0,
      startDate: new Date().toISOString().split('T')[0],
      endDate: '',
      projectManager: '-',
      projectStatus: 'ACTIVE',
      description: 'ไซต์งานเพิ่มด่วน',
      createdAt: new Date().toLocaleString('th-TH'),
      updatedAt: new Date().toLocaleString('th-TH')
    };

    onCreateProject(newPrj);
    onUpdateMasterData({ ...masterData, sites: [...masterData.sites, clean] });
    setQuickSiteName('');
    setIsQuickSiteModalOpen(false);
    showToast(`เพิ่มไซต์งาน "${clean}" เรียบร้อย`, 'success');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-2xs p-6 space-y-4">
        <div className="flex flex-wrap justify-between items-center gap-4">
          <div>
            <h2 className="text-lg font-bold text-[#0D47A1] flex items-center gap-2">
              <Database className="w-5 h-5 text-[#1565C0]" />
              <span>จัดการข้อมูลหลัก (DATA Master Management)</span>
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              จัดการฐานข้อมูลโครงการ/ไซต์งาน พร้อมมูลค่าโครงการ และฐานข้อมูลผู้ขาย
            </p>
          </div>

          <div className="flex items-center gap-2">
            {activeTab === 'projects' && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setQuickSiteName('');
                    setIsQuickSiteModalOpen(true);
                  }}
                  className="px-3 py-2 bg-blue-50 hover:bg-blue-100 text-[#1565C0] border border-blue-200 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  <span>+ เพิ่มไซต์งานด่วน</span>
                </button>
                <button
                  type="button"
                  onClick={handleOpenAddProject}
                  className="px-3.5 py-2 bg-[#1565C0] hover:bg-[#0D47A1] text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
                >
                  <Plus className="w-4 h-4" />
                  <span>สร้างโครงการใหม่ / เพิ่มไซต์งาน</span>
                </button>
              </>
            )}
            {activeTab === 'vendors' && (
              <button
                type="button"
                onClick={handleOpenAddVendor}
                className="px-3.5 py-2 bg-[#1565C0] hover:bg-[#0D47A1] text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
              >
                <Plus className="w-4 h-4" />
                <span>+ เพิ่มผู้ขายใหม่</span>
              </button>
            )}
            {activeTab === 'branches' && (
              <button
                type="button"
                onClick={handleOpenAddBranch}
                className="px-3.5 py-2 bg-[#1565C0] hover:bg-[#0D47A1] text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
              >
                <Plus className="w-4 h-4" />
                <span>+ เพิ่มสาขาใหม่</span>
              </button>
            )}
          </div>
        </div>

        {/* Tab Selector: 3 tabs (Projects, Vendors, Branches) */}
        <div className="flex gap-2 pt-2 border-t border-gray-100">
          <button
            onClick={() => {
              setActiveTab('projects');
              setSearch('');
            }}
            className={`py-2 px-4 text-xs font-semibold rounded-lg flex items-center gap-2 transition-all cursor-pointer ${
              activeTab === 'projects'
                ? 'bg-[#1565C0] text-white shadow-xs'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            <Briefcase className="w-4 h-4" />
            <span>โครงการ / ไซต์งาน & มูลค่าโครงการ ({projects.length})</span>
          </button>

          <button
            onClick={() => {
              setActiveTab('vendors');
              setSearch('');
            }}
            className={`py-2 px-4 text-xs font-semibold rounded-lg flex items-center gap-2 transition-all cursor-pointer ${
              activeTab === 'vendors'
                ? 'bg-[#1565C0] text-white shadow-xs'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            <Building className="w-4 h-4" />
            <span>ผู้ขายและร้านค้า ({masterData.vendors.length})</span>
          </button>

          <button
            onClick={() => {
              setActiveTab('branches');
              setSearch('');
            }}
            className={`py-2 px-4 text-xs font-semibold rounded-lg flex items-center gap-2 transition-all cursor-pointer ${
              activeTab === 'branches'
                ? 'bg-[#1565C0] text-white shadow-xs'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            <GitBranch className="w-4 h-4" />
            <span>สาขา ({masterData.branches.length})</span>
          </button>
        </div>

        {/* Search Bar */}
        <div className="pt-2">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-3 text-gray-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                activeTab === 'projects'
                  ? 'ค้นหาตามรหัสโครงการ, ชื่อไซต์งาน, หรือผู้ว่าจ้าง...'
                  : activeTab === 'vendors'
                  ? 'ค้นหาชื่อผู้ขาย หรือ เลขประจำตัวผู้เสียภาษี...'
                  : 'ค้นหารหัสสาขา หรือชื่อสาขา...'
              }
              className="w-full h-10 pl-9 pr-4 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-[#1565C0]"
            />
          </div>
        </div>
      </div>

      {/* Content View */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-2xs overflow-hidden">
        {/* TAB 1: PROJECTS (โครงการ / ไซต์งาน พร้อมมูลค่าโครงการและการแก้ไข) */}
        {activeTab === 'projects' && (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-gray-50 text-gray-600 border-b border-gray-200 font-medium">
                <tr>
                  <th className="py-3 px-4">รหัสโครงการ</th>
                  <th className="py-3 px-4">ชื่อโครงการ / ไซต์งาน (Project Name)</th>
                  <th className="py-3 px-4">ผู้ว่าจ้าง / ลูกค้า</th>
                  <th className="py-3 px-4 text-right">มูลค่าโครงการ (Project Value)</th>
                  <th className="py-3 px-4 text-right">เบิกใช้จริงก่อน VAT</th>
                  <th className="py-3 px-4 text-right">งบคงเหลือ</th>
                  <th className="py-3 px-4 text-center">การใช้งบ (%)</th>
                  <th className="py-3 px-4 text-center">สถานะ</th>
                  <th className="py-3 px-4 text-right">จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 font-mono">
                {filteredProjects.map((p) => (
                  <tr key={p.projectId} className="hover:bg-blue-50/30">
                    <td className="py-3 px-4 font-bold text-[#0D47A1]">{p.projectCode}</td>
                    <td className="py-3 px-4 font-sans font-semibold text-gray-900">{p.projectName}</td>
                    <td className="py-3 px-4 font-sans text-gray-600">{p.customer || p.customerName || '-'}</td>
                    <td className="py-3 px-4 text-right font-bold text-gray-900 text-sm">
                      {formatCurrency(p.projectValue)}
                    </td>
                    <td className="py-3 px-4 text-right font-semibold text-blue-900">
                      {formatCurrency(p.actualExpense)}
                    </td>
                    <td className="py-3 px-4 text-right font-bold text-emerald-700">
                      {formatCurrency(p.remainingValue)}
                    </td>
                    <td className="py-3 px-4 text-center font-sans">
                      <div className="flex items-center justify-center gap-2">
                        <div className="w-16 h-2 bg-gray-200 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              p.costPct > 90 ? 'bg-red-500' : p.costPct > 70 ? 'bg-amber-500' : 'bg-emerald-500'
                            }`}
                            style={{ width: `${Math.min(100, p.costPct)}%` }}
                          />
                        </div>
                        <span className="font-bold text-[11px] font-mono">{p.costPct.toFixed(1)}%</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-center font-sans">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          p.projectStatus === 'ACTIVE'
                            ? 'bg-green-100 text-green-800'
                            : p.projectStatus === 'COMPLETED'
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {p.projectStatus}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-sans">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleOpenEditProject(p)}
                          className="px-2.5 py-1 text-xs font-semibold text-[#1565C0] bg-blue-50 hover:bg-blue-100 rounded-lg flex items-center gap-1 transition-colors cursor-pointer"
                          title="แก้ไขข้อมูลโครงการ & มูลค่าโครงการ"
                        >
                          <Edit className="w-3.5 h-3.5" />
                          <span>แก้ไข</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteProject(p)}
                          className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                          title="ลบโครงการ"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* TAB 2: VENDORS (ผู้ขายและร้านค้า) */}
        {activeTab === 'vendors' && (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-gray-50 text-gray-600 border-b border-gray-200 font-medium">
                <tr>
                  <th className="py-3 px-4">ลำดับ</th>
                  <th className="py-3 px-4">ชื่อบริษัท / ผู้ขาย (Company Name)</th>
                  <th className="py-3 px-4">เลขประจำตัวผู้เสียภาษี (TIN 13 หลัก)</th>
                  <th className="py-3 px-4 text-center">จำนวนครั้งที่สั่งซื้อ</th>
                  <th className="py-3 px-4 text-right">ยอดสั่งซื้อสะสม</th>
                  <th className="py-3 px-4 text-right">จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredVendors.map((v, idx) => {
                  const stat = vendorStats[v.companyName] || { count: 0, totalAmount: 0 };
                  const originalIndex = masterData.vendors.findIndex((item) => item.companyName === v.companyName);
                  return (
                    <tr key={idx} className="hover:bg-blue-50/30">
                      <td className="py-3 px-4 text-gray-400 font-mono">{idx + 1}</td>
                      <td className="py-3 px-4 font-semibold text-gray-900">{v.companyName}</td>
                      <td className="py-3 px-4 font-mono">
                        {v.taxId ? (
                          <span className="bg-gray-100 text-gray-800 px-2 py-0.5 rounded text-[11px]">
                            {v.taxId}
                          </span>
                        ) : (
                          <span className="text-gray-400 italic">ไม่ได้ระบุ</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-center font-mono">
                        {stat.count > 0 ? (
                          <span className="font-bold text-blue-900">{stat.count} บิล</span>
                        ) : (
                          <span className="text-gray-400">0</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-[#0D47A1]">
                        {formatCurrency(stat.totalAmount)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => handleOpenEditVendor(originalIndex)}
                            className="p-1.5 text-gray-600 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                            title="แก้ไขข้อมูล"
                          >
                            <Edit className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteVendor(originalIndex)}
                            className="p-1.5 text-gray-600 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                            title="ลบผู้ขาย"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* TAB 3: BRANCHES (สาขา) */}
        {activeTab === 'branches' && (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-gray-50 text-gray-600 border-b border-gray-200 font-medium">
                <tr>
                  <th className="py-3 px-4">ลำดับ</th>
                  <th className="py-3 px-4">รหัสสาขา (Branch Code)</th>
                  <th className="py-3 px-4">ชื่อสาขา (Branch Name)</th>
                  <th className="py-3 px-4">หมายเหตุ</th>
                  <th className="py-3 px-4 text-right">จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredBranches.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-gray-400">
                      ยังไม่มีข้อมูลสาขา หรือไม่พบสาขาที่ค้นหา (กดปุ่ม "+ เพิ่มสาขาใหม่" เพื่อเริ่มบันทึก)
                    </td>
                  </tr>
                ) : (
                  filteredBranches.map((b, idx) => {
                    const originalIndex = masterData.branches.indexOf(b.branchName);
                    return (
                      <tr key={idx} className="hover:bg-blue-50/30">
                        <td className="py-3 px-4 text-gray-400 font-mono">{idx + 1}</td>
                        <td className="py-3 px-4 font-mono font-bold text-[#0D47A1]">
                          <span className="bg-blue-50 text-[#1565C0] px-2 py-0.5 rounded border border-blue-200 font-mono">
                            {b.branchCode}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-semibold text-gray-900">{b.branchName}</td>
                        <td className="py-3 px-4 text-gray-500">{b.notes || '-'}</td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => handleOpenEditBranch(originalIndex >= 0 ? originalIndex : idx)}
                              className="p-1.5 text-gray-600 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                              title="แก้ไขข้อมูลสาขา"
                            >
                              <Edit className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteBranch(originalIndex >= 0 ? originalIndex : idx)}
                              className="p-1.5 text-gray-600 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                              title="ลบสาขา"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Add/Edit Project (ตรงตามแบบหน้าโครงการ) */}
      {isProjectModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-lg w-full p-6 space-y-4">
            <div className="flex justify-between items-center border-b border-gray-100 pb-3">
              <h3 className="text-base font-bold text-[#0D47A1]">
                {editingProject ? 'แก้ไขข้อมูลโครงการ & มูลค่าสัญญา' : 'เพิ่มโครงการ / ไซต์งานใหม่'}
              </h3>
              <button
                type="button"
                onClick={() => setIsProjectModalOpen(false)}
                className="text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveProject} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">
                    รหัสโครงการ (Project Code) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={prjCode}
                    onChange={(e) => setPrjCode(e.target.value)}
                    placeholder="เช่น PRJ-00001"
                    className="w-full h-9 px-3 border border-gray-200 rounded-lg font-mono focus:outline-none focus:border-[#1565C0]"
                    required
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">
                    สถานะโครงการ (Status)
                  </label>
                  <select
                    value={prjStatus}
                    onChange={(e) => setPrjStatus(e.target.value as ProjectStatus)}
                    className="w-full h-9 px-3 border border-gray-200 rounded-lg bg-white font-semibold focus:outline-none focus:border-[#1565C0]"
                  >
                    <option value="ACTIVE">ACTIVE (กำลังดำเนินงาน)</option>
                    <option value="ON_HOLD">ON_HOLD (พักชั่วคราว)</option>
                    <option value="COMPLETED">COMPLETED (เสร็จสิ้น)</option>
                    <option value="CANCELLED">CANCELLED (ยกเลิก)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1">
                  ชื่อโครงการ / ไซต์งาน (Project Name) <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={prjName}
                  onChange={(e) => setPrjName(e.target.value)}
                  placeholder="เช่น โครงการระบบดับเพลิง กฟผ. วังน้อย"
                  className="w-full h-9 px-3 border border-gray-200 rounded-lg font-semibold text-gray-900 focus:outline-none focus:border-[#1565C0]"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">
                    ผู้ว่าจ้าง / ลูกค้า (Customer / Client)
                  </label>
                  <input
                    type="text"
                    value={prjCustomer}
                    onChange={(e) => setPrjCustomer(e.target.value)}
                    placeholder="เช่น การไฟฟ้าฝ่ายผลิตแห่งประเทศไทย"
                    className="w-full h-9 px-3 border border-gray-200 rounded-lg focus:outline-none focus:border-[#1565C0]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#0D47A1] mb-1">
                    มูลค่าโครงการ (Project Value / Contract Budget) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={prjValue}
                    onChange={(e) => setPrjValue(e.target.value === '' ? '' : parseFloat(e.target.value))}
                    placeholder="0.00"
                    className="w-full h-9 px-3 border border-blue-300 rounded-lg font-mono font-bold text-sm text-[#0D47A1] focus:outline-none focus:border-[#1565C0]"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">วันที่เริ่มต้น</label>
                  <input
                    type="date"
                    value={prjStartDate}
                    onChange={(e) => setPrjStartDate(e.target.value)}
                    className="w-full h-9 px-3 border border-gray-200 rounded-lg focus:outline-none focus:border-[#1565C0]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">วันที่สิ้นสุดตามสัญญา</label>
                  <input
                    type="date"
                    value={prjEndDate}
                    onChange={(e) => setPrjEndDate(e.target.value)}
                    className="w-full h-9 px-3 border border-gray-200 rounded-lg focus:outline-none focus:border-[#1565C0]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1">ผู้จัดการโครงการ / วิศวกรผู้ควบคุม</label>
                <input
                  type="text"
                  value={prjManager}
                  onChange={(e) => setPrjManager(e.target.value)}
                  placeholder="เช่น วิศวกรสมศักดิ์ ช่างใหญ่"
                  className="w-full h-9 px-3 border border-gray-200 rounded-lg focus:outline-none focus:border-[#1565C0]"
                />
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1">รายละเอียดเพิ่มเติม</label>
                <textarea
                  rows={2}
                  value={prjDesc}
                  onChange={(e) => setPrjDesc(e.target.value)}
                  placeholder="ขอบเขตงาน สัญญา หรือหมายเหตุ..."
                  className="w-full p-2.5 border border-gray-200 rounded-lg focus:outline-none focus:border-[#1565C0]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setIsProjectModalOpen(false)}
                  className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-xs font-semibold cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#1565C0] hover:bg-[#0D47A1] text-white rounded-lg text-xs font-semibold cursor-pointer shadow-xs"
                >
                  {editingProject ? 'บันทึกการแก้ไข' : 'บันทึกโครงการ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Add/Edit Vendor */}
      {isVendorModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-base font-bold text-[#0D47A1]">
              {editingVendorIndex !== null ? 'แก้ไขข้อมูลผู้ขาย' : 'เพิ่มผู้ขายใหม่'}
            </h3>
            <form onSubmit={handleSaveVendor} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  ชื่อบริษัท / ร้านค้าผู้ขาย <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={vendorName}
                  onChange={(e) => setVendorName(e.target.value)}
                  placeholder="เช่น บจก. ปูนซิเมนต์ไทย"
                  className="w-full h-10 px-3 border border-gray-200 rounded-lg text-xs focus:outline-none focus:border-[#1565C0]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  เลขประจำตัวผู้เสียภาษี (TIN 13 หลัก)
                </label>
                <input
                  type="text"
                  maxLength={13}
                  value={vendorTin}
                  onChange={(e) => setVendorTin(e.target.value.replace(/\D/g, ''))}
                  placeholder="0105514002891"
                  className="w-full h-10 px-3 border border-gray-200 rounded-lg text-xs font-mono focus:outline-none focus:border-[#1565C0]"
                />
                <span className="text-[10px] text-gray-400 mt-1 block">
                  ตัวเลข 13 หลัก สำหรับดึงอัตโนมัติในแบบฟอร์มบันทึกบิล
                </span>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setIsVendorModalOpen(false)}
                  className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-xs font-medium cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#1565C0] hover:bg-[#0D47A1] text-white rounded-lg text-xs font-semibold cursor-pointer shadow-xs"
                >
                  บันทึกข้อมูล
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Modal Quick Add Site */}
      {isQuickSiteModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6 space-y-4">
            <div className="flex justify-between items-center border-b border-gray-100 pb-3">
              <h3 className="text-base font-bold text-[#0D47A1] flex items-center gap-2">
                <MapPin className="w-5 h-5 text-[#1565C0]" />
                <span>เพิ่มไซต์งานด่วน (Quick Add Site)</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsQuickSiteModalOpen(false)}
                className="text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveQuickSite} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  ชื่อไซต์งาน / สถานที่ปฏิบัติงาน <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={quickSiteName}
                  onChange={(e) => setQuickSiteName(e.target.value)}
                  placeholder="เช่น โครงการก่อสร้างอาคารสำนักงานใหญ่ สาทร"
                  className="w-full h-10 px-3 border border-gray-200 rounded-lg text-xs focus:outline-none focus:border-[#1565C0]"
                  required
                  autoFocus
                />
                <span className="text-[10px] text-gray-400 mt-1 block">
                  ระบบจะเพิ่มชื่อนี้ลงในรายการไซต์งานและสร้างรหัสโครงการให้พร้อมใช้งานทันที
                </span>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setIsQuickSiteModalOpen(false)}
                  className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-xs font-medium cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#1565C0] hover:bg-[#0D47A1] text-white rounded-lg text-xs font-semibold cursor-pointer shadow-xs"
                >
                  บันทึกไซต์งาน
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Add/Edit Branch */}
      {isBranchModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6 space-y-4">
            <div className="flex justify-between items-center border-b border-gray-100 pb-3">
              <h3 className="text-base font-bold text-[#0D47A1] flex items-center gap-2">
                <GitBranch className="w-5 h-5 text-[#1565C0]" />
                <span>{editingBranchIndex !== null ? 'แก้ไขข้อมูลสาขา' : 'เพิ่มสาขาใหม่'}</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsBranchModalOpen(false)}
                className="text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveBranch} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-gray-700 mb-1">
                  รหัสสาขา (Branch Code)
                </label>
                <input
                  type="text"
                  value={branchCode}
                  onChange={(e) => setBranchCode(e.target.value)}
                  placeholder="เช่น 00000 (สำนักงานใหญ่), 00001, BR-01"
                  className="w-full h-10 px-3 border border-gray-200 rounded-lg font-mono focus:outline-none focus:border-[#1565C0]"
                />
                <span className="text-[10px] text-gray-400 mt-1 block">
                  หากเป็นสำนักงานใหญ่สามารถระบุ 00000
                </span>
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1">
                  ชื่อสาขา (Branch Name) <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={branchName}
                  onChange={(e) => setBranchName(e.target.value)}
                  placeholder="เช่น สำนักงานใหญ่, สาขา 1, สาขาบางนา"
                  className="w-full h-10 px-3 border border-gray-200 rounded-lg font-medium focus:outline-none focus:border-[#1565C0]"
                  required
                  autoFocus
                />
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1">
                  หมายเหตุ / รายละเอียดที่ตั้ง
                </label>
                <textarea
                  value={branchNotes}
                  onChange={(e) => setBranchNotes(e.target.value)}
                  rows={2}
                  placeholder="ระบุที่ตั้งหรือรายละเอียดเพิ่มเติม..."
                  className="w-full p-2.5 border border-gray-200 rounded-lg focus:outline-none focus:border-[#1565C0]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setIsBranchModalOpen(false)}
                  className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-xs font-medium cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#1565C0] hover:bg-[#0D47A1] text-white rounded-lg text-xs font-semibold cursor-pointer shadow-xs"
                >
                  บันทึกข้อมูลสาขา
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
