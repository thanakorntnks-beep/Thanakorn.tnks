import React, { useState, useMemo, useEffect } from 'react';
import {
  CheckCircle2,
  XCircle,
  AlertCircle,
  Sparkles,
  Calculator,
  RotateCcw,
  Check,
  Percent,
  Receipt,
  FileText,
  DollarSign,
  Plus,
  X
} from 'lucide-react';
import { ExpenseTransaction, MasterData, MasterVendor } from '../types/expense';
import { ProjectMaster } from '../types/project';

interface NewExpenseFormProps {
  masterData: MasterData;
  projects: ProjectMaster[];
  transactions: ExpenseTransaction[];
  editRecord: ExpenseTransaction | null;
  onSave: (tx: Partial<ExpenseTransaction>, isSaveAndNew: boolean) => void;
  onCancelEdit: () => void;
  showToast: (msg: string, type: 'success' | 'error' | 'warning' | 'info') => void;
  canEditVat: boolean;
  canOverrideValidation: boolean;
  onAddVendor?: (newVendor: MasterVendor) => void;
}

interface CategoryInputState {
  raw: number | '';
  isVatInclusive: boolean;
}

export const NewExpenseForm: React.FC<NewExpenseFormProps> = ({
  masterData,
  projects,
  transactions,
  editRecord,
  onSave,
  onCancelEdit,
  showToast,
  canEditVat,
  canOverrideValidation,
  onAddVendor
}) => {
  // Document Information
  const [date, setDate] = useState(editRecord?.date || new Date().toISOString().split('T')[0]);
  const [billType, setBillType] = useState<'TAX BILL' | 'CASH BILL'>(editRecord?.billType || 'TAX BILL');
  const [selectedProjectId, setSelectedProjectId] = useState<string>(
    editRecord?.projectId || projects[0]?.projectId || ''
  );
  const [vendor, setVendor] = useState(editRecord?.companyName || masterData.vendors[0]?.companyName || '');
  const [tin, setTin] = useState(editRecord?.tin || masterData.vendors[0]?.taxId || '');
  const [docNo, setDocNo] = useState(editRecord?.documentNo || '');
  const [branch, setBranch] = useState(editRecord?.branch || '');
  const [desc, setDesc] = useState(editRecord?.description || '');
  const [attachmentUrl, setAttachmentUrl] = useState(editRecord?.attachmentUrl || '');

  // Add Vendor Modal State
  const [isAddVendorModalOpen, setIsAddVendorModalOpen] = useState(false);
  const [newVendorName, setNewVendorName] = useState('');
  const [newVendorTin, setNewVendorTin] = useState('');

  const handleSaveNewVendor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newVendorName.trim()) return showToast('กรุณาระบุชื่อผู้ขาย/บริษัท', 'warning');
    const name = newVendorName.trim();
    const cleanTin = newVendorTin.replace(/\D/g, '');

    if (masterData.vendors.some((v) => v.companyName === name)) {
      return showToast('มีชื่อผู้ขายนี้ในระบบแล้ว', 'warning');
    }

    const createdVendor: MasterVendor = { companyName: name, taxId: cleanTin };
    if (onAddVendor) {
      onAddVendor(createdVendor);
    } else {
      masterData.vendors.push(createdVendor);
    }

    setVendor(name);
    setTin(cleanTin);
    setIsAddVendorModalOpen(false);
    showToast(`เพิ่มผู้ขาย "${name}" เรียบร้อย`, 'success');
  };

  // Duplicate Document warning state
  const [duplicateWarning, setDuplicateWarning] = useState<ExpenseTransaction | null>(null);

  // 10 Categories State with "รวม VAT" toggle
  const initialCategoryState = (
    fieldKey: keyof ExpenseTransaction,
    defaultValue: number | undefined
  ): CategoryInputState => {
    const rawVal = editRecord?.categoryRawInputs?.[fieldKey as string];
    const flag = editRecord?.categoryVatFlags?.[fieldKey as string] || false;
    if (typeof rawVal === 'number' && rawVal > 0) {
      return { raw: rawVal, isVatInclusive: flag };
    }
    const netVal = defaultValue || 0;
    return {
      raw: netVal > 0 ? netVal : '',
      isVatInclusive: false
    };
  };

  const [catMaterials, setCatMaterials] = useState<CategoryInputState>(
    initialCategoryState('onSiteMaterials', editRecord?.onSiteMaterials)
  );
  const [catConsumables, setCatConsumables] = useState<CategoryInputState>(
    initialCategoryState('consumables', editRecord?.consumables)
  );
  const [catTools, setCatTools] = useState<CategoryInputState>(
    initialCategoryState('toolsEquipment', editRecord?.toolsEquipment)
  );
  const [catFuel, setCatFuel] = useState<CategoryInputState>(
    initialCategoryState('fuelToll', editRecord?.fuelToll)
  );
  const [catRental, setCatRental] = useState<CategoryInputState>(
    initialCategoryState('rentalService', editRecord?.rentalService)
  );
  const [catEntertainment, setCatEntertainment] = useState<CategoryInputState>(
    initialCategoryState('entertainment', editRecord?.entertainment)
  );
  const [catGeneral, setCatGeneral] = useState<CategoryInputState>(
    initialCategoryState('generalExpenses', editRecord?.generalExpenses)
  );
  const [catLabor, setCatLabor] = useState<CategoryInputState>(
    initialCategoryState('laborCost', editRecord?.laborCost)
  );
  const [catTax, setCatTax] = useState<CategoryInputState>(
    initialCategoryState('taxExpense', editRecord?.taxExpense)
  );
  const [catDiscount, setCatDiscount] = useState<CategoryInputState>(
    initialCategoryState('discount', editRecord?.discount)
  );

  // Document Totals
  const [enteredPrice, setEnteredPrice] = useState<number | ''>(editRecord?.price || '');
  const [enteredVat, setEnteredVat] = useState<number | ''>(editRecord?.vat !== undefined ? editRecord.vat : '');
  const [enteredTotalAmount, setEnteredTotalAmount] = useState<number | ''>(
    editRecord?.totalAmount || editRecord?.pricePlusVat || ''
  );

  // Validation override reason
  const [overrideReason, setOverrideReason] = useState('');

  // Auto fill TIN when vendor changes
  const handleVendorChange = (company: string) => {
    setVendor(company);
    const match = masterData.vendors.find((v) => v.companyName === company);
    if (match) setTin(match.taxId);
  };

  // Duplicate Document check
  const handleDocNoBlur = () => {
    if (!docNo.trim()) return;
    const cleanDoc = docNo.trim().toLowerCase();
    const cleanVendor = vendor.trim().toLowerCase();
    const dup = transactions.find(
      (t) =>
        t.recordStatus !== 'DELETED' &&
        t.documentNo.trim().toLowerCase() === cleanDoc &&
        (!cleanVendor || t.companyName.trim().toLowerCase() === cleanVendor) &&
        (!editRecord || t.recordId !== editRecord.recordId)
    );
    setDuplicateWarning(dup || null);
  };

  // Helper to calculate Net and VAT for a single category
  // Formula required by user:
  // netAmount = ROUND(grossAmount / 1.07, 2)
  // vatAmount = ROUND(grossAmount - netAmount, 2)
  const calcCategory = (state: CategoryInputState) => {
    const rawNum = typeof state.raw === 'number' ? state.raw : 0;
    if (rawNum <= 0) return { net: 0, vat: 0, gross: 0 };

    if (billType === 'TAX BILL' && state.isVatInclusive) {
      const net = Math.round(((rawNum / 1.07) + Number.EPSILON) * 100) / 100;
      const vat = Math.round(((rawNum - net) + Number.EPSILON) * 100) / 100;
      return { net, vat, gross: rawNum };
    }
    // Not VAT-inclusive or Cash Bill
    return { net: rawNum, vat: 0, gross: rawNum };
  };

  // Category breakdown calculations
  const breakdown = useMemo(() => {
    const materials = calcCategory(catMaterials);
    const consumables = calcCategory(catConsumables);
    const tools = calcCategory(catTools);
    const fuel = calcCategory(catFuel);
    const rental = calcCategory(catRental);
    const entertainment = calcCategory(catEntertainment);
    const general = calcCategory(catGeneral);
    const labor = calcCategory(catLabor);
    const tax = calcCategory(catTax);
    const discount = calcCategory(catDiscount);

    const sumCategoriesNet =
      materials.net +
      consumables.net +
      tools.net +
      fuel.net +
      rental.net +
      entertainment.net +
      general.net +
      labor.net +
      tax.net;

    const netTotal = Math.round((sumCategoriesNet - discount.net + Number.EPSILON) * 100) / 100;

    const sumCategoriesVat =
      materials.vat +
      consumables.vat +
      tools.vat +
      fuel.vat +
      rental.vat +
      entertainment.vat +
      general.vat +
      labor.vat +
      tax.vat -
      discount.vat;

    const vatTotalFromInclusive = Math.max(0, Math.round((sumCategoriesVat + Number.EPSILON) * 100) / 100);

    return {
      materials,
      consumables,
      tools,
      fuel,
      rental,
      entertainment,
      general,
      labor,
      tax,
      discount,
      netTotal,
      vatTotalFromInclusive
    };
  }, [
    catMaterials,
    catConsumables,
    catTools,
    catFuel,
    catRental,
    catEntertainment,
    catGeneral,
    catLabor,
    catTax,
    catDiscount,
    billType
  ]);

  // Handle bill type change
  const handleBillTypeChange = (newType: 'TAX BILL' | 'CASH BILL') => {
    setBillType(newType);
    if (newType === 'CASH BILL') {
      setEnteredVat(0);
      if (typeof enteredPrice === 'number') {
        setEnteredTotalAmount(enteredPrice);
      }
    }
  };

  // Document totals calculations & difference
  const numEnteredPrice = typeof enteredPrice === 'number' ? enteredPrice : 0;
  const numEnteredVat = typeof enteredVat === 'number' ? enteredVat : 0;
  const numEnteredTotal = typeof enteredTotalAmount === 'number' ? enteredTotalAmount : 0;

  // Auto-fill Document Totals from Category Allocations
  const autoFillFromCategories = () => {
    const net = breakdown.netTotal;
    setEnteredPrice(net);

    if (billType === 'CASH BILL') {
      setEnteredVat(0);
      setEnteredTotalAmount(net);
      showToast('ดึงยอดรวมจากหมวดค่าใช้จ่ายเรียบร้อย (CASH BILL ไม่มี VAT)', 'info');
      return;
    }

    // For TAX BILL:
    // If user marked any category as "รวม VAT", use the sum of VATs; otherwise calculate standard 7%
    let calcVat = breakdown.vatTotalFromInclusive;
    if (calcVat <= 0 && net > 0) {
      calcVat = Math.round((net * 0.07 + Number.EPSILON) * 100) / 100;
    }
    const gross = Math.round((net + calcVat + Number.EPSILON) * 100) / 100;

    setEnteredVat(calcVat);
    setEnteredTotalAmount(gross);
    showToast('ดึงยอดรวมจากหมวดค่าใช้จ่ายและคำนวณ VAT อัตโนมัติแล้ว', 'success');
  };

  // Handle Manual change of Total Amount
  const handleTotalAmountChange = (valStr: string) => {
    if (valStr === '') {
      setEnteredTotalAmount('');
      return;
    }
    const gross = parseFloat(valStr);
    setEnteredTotalAmount(gross);

    if (billType === 'CASH BILL') {
      setEnteredPrice(gross);
      setEnteredVat(0);
    } else {
      // Suggest Net and VAT if price not explicitly entered
      const net = Math.round(((gross / 1.07) + Number.EPSILON) * 100) / 100;
      const vat = Math.round(((gross - net) + Number.EPSILON) * 100) / 100;
      setEnteredPrice(net);
      setEnteredVat(vat);
    }
  };

  // Handle Manual change of Price
  const handlePriceChange = (valStr: string) => {
    if (valStr === '') {
      setEnteredPrice('');
      return;
    }
    const net = parseFloat(valStr);
    setEnteredPrice(net);

    if (billType === 'CASH BILL') {
      setEnteredVat(0);
      setEnteredTotalAmount(net);
    } else {
      const vat = Math.round((net * 0.07 + Number.EPSILON) * 100) / 100;
      const gross = Math.round((net + vat + Number.EPSILON) * 100) / 100;
      setEnteredVat(vat);
      setEnteredTotalAmount(gross);
    }
  };

  // Difference:
  // Difference = Price (Before VAT) - Total Net of Categories
  // If difference is 0 (or within 0.03 tolerance), VALIDATION PASS!
  const difference = useMemo(() => {
    const target = billType === 'CASH BILL' ? (numEnteredPrice || numEnteredTotal) : numEnteredPrice;
    return Math.round((target - breakdown.netTotal + Number.EPSILON) * 100) / 100;
  }, [billType, numEnteredPrice, numEnteredTotal, breakdown.netTotal]);

  const isPass = Math.abs(difference) <= 0.03 && (numEnteredPrice > 0 || numEnteredTotal > 0);

  // Selected Project Summary
  const selectedProject = useMemo(() => {
    return projects.find((p) => p.projectId === selectedProjectId) || null;
  }, [selectedProjectId, projects]);

  const projectCostSummary = useMemo(() => {
    if (!selectedProject) return null;
    let actualNet = 0;
    transactions.forEach((tx) => {
      if (
        tx.recordStatus !== 'DELETED' &&
        (tx.projectId === selectedProject.projectId || tx.site === selectedProject.projectName)
      ) {
        actualNet += tx.price;
      }
    });
    const remaining = selectedProject.projectValue - actualNet;
    const pct = selectedProject.projectValue > 0 ? (actualNet / selectedProject.projectValue) * 100 : 0;
    return { actualNet, remaining, pct };
  }, [selectedProject, transactions]);

  // Fast Category Entry: "ใส่ยอดคงเหลือ" button action
  const fillRemaining = (
    setter: React.Dispatch<React.SetStateAction<CategoryInputState>>,
    current: CategoryInputState
  ) => {
    const targetPrice = billType === 'CASH BILL' ? (numEnteredPrice || numEnteredTotal) : numEnteredPrice;
    const currentRemaining = Math.max(0, Math.round((targetPrice - breakdown.netTotal + Number.EPSILON) * 100) / 100);

    if (currentRemaining <= 0) {
      return showToast('ไม่มียอดคงเหลือที่ต้องจัดหมวดเพิ่ม', 'info');
    }

    const currNet = calcCategory(current).net;
    const newNet = Math.round((currNet + currentRemaining + Number.EPSILON) * 100) / 100;

    if (current.isVatInclusive && billType === 'TAX BILL') {
      // If inclusive, convert back to gross
      const newGross = Math.round((newNet * 1.07 + Number.EPSILON) * 100) / 100;
      setter({ raw: newGross, isVatInclusive: true });
    } else {
      setter({ raw: newNet, isVatInclusive: current.isVatInclusive });
    }

    showToast('ใส่ยอดคงเหลือในหมวดนี้เรียบร้อย', 'info');
  };

  const formatCurrency = (val: number) => {
    return '฿' + val.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  // Submit Handler
  const handleSubmit = (isSaveAndNew: boolean) => {
    if (!date) return showToast('กรุณาระบุวันที่ทำรายการ', 'warning');
    if (!docNo.trim()) return showToast('กรุณาระบุเลขที่เอกสาร', 'warning');
    if (!vendor) return showToast('กรุณาเลือกชื่อผู้ขาย', 'warning');
    if (!selectedProject) return showToast('กรุณาเลือกโครงการ / ไซต์งาน', 'warning');

    const finalPrice = numEnteredPrice > 0 ? numEnteredPrice : breakdown.netTotal;
    const finalVat = billType === 'CASH BILL' ? 0 : numEnteredVat;
    const finalTotal =
      numEnteredTotal > 0 ? numEnteredTotal : Math.round((finalPrice + finalVat + Number.EPSILON) * 100) / 100;

    if (finalPrice <= 0 && finalTotal <= 0) {
      return showToast('กรุณากรอกยอดค่าใช้จ่ายในหมวด หรือยอดรวมเอกสาร', 'warning');
    }

    if (!isPass && !canOverrideValidation) {
      return showToast(`ยอดจัดหมวดไม่ตรงกับยอดก่อน VAT (ผลต่าง ${difference.toFixed(2)} บาท)`, 'error');
    }

    // Format leading zeros with "'" for Google Sheet export & storage
    const formatLeadingZero = (val: string): string => {
      const trimmed = val.trim();
      if (/^0/.test(trimmed) && !trimmed.startsWith("'")) {
        return `'${trimmed}`;
      }
      return trimmed;
    };

    const finalBranchRaw = branch.trim() || 'สำนักงานใหญ่';
    const finalBranch = formatLeadingZero(finalBranchRaw);
    const finalDocNo = formatLeadingZero(docNo.trim());
    const finalTin = formatLeadingZero(tin.trim());

    // Summary sheet stores amounts BEFORE VAT in category columns!
    const payload: Partial<ExpenseTransaction> = {
      date,
      dateThai: date.split('-').reverse().join('/'),
      billType,
      site: selectedProject.projectName,
      projectId: selectedProject.projectId,
      companyName: vendor,
      tin: finalTin,
      documentNo: finalDocNo,
      branch: finalBranch,
      description: desc.trim(),
      attachmentUrl: attachmentUrl.trim(),
      price: finalPrice,
      vat: finalVat,
      pricePlusVat: finalTotal,
      totalAmount: finalTotal,
      // Stored BEFORE VAT
      onSiteMaterials: breakdown.materials.net,
      consumables: breakdown.consumables.net,
      toolsEquipment: breakdown.tools.net,
      fuelToll: breakdown.fuel.net,
      rentalService: breakdown.rental.net,
      entertainment: breakdown.entertainment.net,
      generalExpenses: breakdown.general.net,
      laborCost: breakdown.labor.net,
      taxExpense: breakdown.tax.net,
      discount: breakdown.discount.net,
      difference,
      validationStatus: isPass ? 'PASS' : billType === 'CASH BILL' ? 'EXEMPT' : 'NO PASS',
      // Helper state flags for future re-editing
      categoryVatFlags: {
        onSiteMaterials: catMaterials.isVatInclusive,
        consumables: catConsumables.isVatInclusive,
        toolsEquipment: catTools.isVatInclusive,
        fuelToll: catFuel.isVatInclusive,
        rentalService: catRental.isVatInclusive,
        entertainment: catEntertainment.isVatInclusive,
        generalExpenses: catGeneral.isVatInclusive,
        laborCost: catLabor.isVatInclusive,
        taxExpense: catTax.isVatInclusive,
        discount: catDiscount.isVatInclusive
      },
      categoryRawInputs: {
        onSiteMaterials: typeof catMaterials.raw === 'number' ? catMaterials.raw : 0,
        consumables: typeof catConsumables.raw === 'number' ? catConsumables.raw : 0,
        toolsEquipment: typeof catTools.raw === 'number' ? catTools.raw : 0,
        fuelToll: typeof catFuel.raw === 'number' ? catFuel.raw : 0,
        rentalService: typeof catRental.raw === 'number' ? catRental.raw : 0,
        entertainment: typeof catEntertainment.raw === 'number' ? catEntertainment.raw : 0,
        generalExpenses: typeof catGeneral.raw === 'number' ? catGeneral.raw : 0,
        laborCost: typeof catLabor.raw === 'number' ? catLabor.raw : 0,
        taxExpense: typeof catTax.raw === 'number' ? catTax.raw : 0,
        discount: typeof catDiscount.raw === 'number' ? catDiscount.raw : 0
      }
    };

    onSave(payload, isSaveAndNew);
  };

  // Category rendering helper
  const renderCategoryField = (
    label: string,
    enLabel: string,
    state: CategoryInputState,
    setter: React.Dispatch<React.SetStateAction<CategoryInputState>>,
    isDiscount = false
  ) => {
    const calc = calcCategory(state);
    const hasValue = typeof state.raw === 'number' && state.raw > 0;

    return (
      <div
        className={`p-3.5 rounded-xl border transition-all ${
          isDiscount
            ? 'bg-rose-50/50 border-rose-200'
            : state.isVatInclusive && billType === 'TAX BILL'
            ? 'bg-blue-50/60 border-blue-200'
            : 'bg-white border-gray-200 hover:border-gray-300'
        }`}
      >
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <div className="flex items-center gap-1.5">
            <span className={`text-xs font-semibold ${isDiscount ? 'text-rose-700' : 'text-gray-800'}`}>
              {label}
            </span>
            <span className="text-[11px] text-gray-400">({enLabel})</span>
          </div>

          <div className="flex items-center gap-2">
            {!isDiscount && (
              <button
                type="button"
                onClick={() => fillRemaining(setter, state)}
                className="text-[11px] text-[#1565C0] hover:text-[#0D47A1] hover:underline font-medium"
              >
                ใส่ยอดคงเหลือ
              </button>
            )}

            {hasValue && (
              <button
                type="button"
                onClick={() => setter({ raw: '', isVatInclusive: false })}
                className="text-gray-400 hover:text-gray-600 text-xs px-1"
                title="ล้างค่า"
              >
                ✕
              </button>
            )}
          </div>
        </div>

        {/* Input & [ รวม VAT ] Control */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <input
              type="number"
              step="0.01"
              value={state.raw}
              onChange={(e) =>
                setter((prev) => ({
                  ...prev,
                  raw: e.target.value === '' ? '' : parseFloat(e.target.value)
                }))
              }
              placeholder="0.00"
              className={`w-full h-10 px-3 rounded-lg text-sm font-mono border focus:outline-none focus:ring-2 ${
                isDiscount
                  ? 'border-rose-300 text-rose-700 focus:ring-rose-400'
                  : 'border-gray-200 text-gray-900 focus:ring-blue-500/20 focus:border-[#1565C0]'
              }`}
            />
          </div>

          {/* [ รวม VAT ] Toggle Button */}
          {billType === 'TAX BILL' && (
            <button
              type="button"
              onClick={() =>
                setter((prev) => ({
                  ...prev,
                  isVatInclusive: !prev.isVatInclusive
                }))
              }
              className={`h-10 px-3 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                state.isVatInclusive
                  ? 'bg-[#1565C0] text-white shadow-xs border border-[#1565C0]'
                  : 'bg-gray-100 hover:bg-gray-200 text-gray-700 border border-gray-200'
              }`}
              title="คลิกหากยอดเงินที่ได้รับจากใบเสร็จเป็นราคารวม VAT แล้ว"
            >
              {state.isVatInclusive ? (
                <>
                  <Check className="w-3.5 h-3.5 text-white" />
                  <span>ราคารวม VAT</span>
                </>
              ) : (
                <>
                  <span>[ รวม VAT ]</span>
                </>
              )}
            </button>
          )}
        </div>

        {/* Secondary Display Text: Before VAT & VAT */}
        <div className="mt-1.5 min-h-[18px] text-[11px] flex items-center justify-between">
          {hasValue ? (
            state.isVatInclusive && billType === 'TAX BILL' ? (
              <div className="flex items-center gap-2 text-blue-900 font-medium">
                <span className="bg-blue-100 text-blue-800 px-1.5 py-0.5 rounded text-[10px] font-bold">
                  รวม VAT
                </span>
                <span>
                  ก่อน VAT: <strong>{formatCurrency(calc.net)}</strong>
                </span>
                <span className="text-gray-300">|</span>
                <span className="text-emerald-700">
                  VAT: <strong>{formatCurrency(calc.vat)}</strong>
                </span>
              </div>
            ) : (
              <div className="text-gray-500">
                <span>
                  ก่อน VAT: <strong className="text-gray-700 font-mono">{formatCurrency(calc.net)}</strong>
                </span>
                {billType === 'TAX BILL' && (
                  <span className="text-gray-400 ml-1.5 text-[10px]">(ไม่รวม VAT)</span>
                )}
              </div>
            )
          ) : (
            <span className="text-gray-400 text-[10px]">
              {isDiscount ? 'ยอดส่วนลดจะนำไปหักออกจากยอดค่าใช้จ่ายสุทธิ' : 'ยังไม่ได้ระบุยอดเงิน'}
            </span>
          )}

          {hasValue && state.isVatInclusive && billType === 'TAX BILL' && (
            <span className="text-[10px] text-gray-400 font-mono">บันทึกลงชีต: {calc.net.toFixed(2)} ฿</span>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      {/* Section 1: ข้อมูลเอกสาร & โครงการ */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-2xs overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-200 bg-[#F8FAFC] flex justify-between items-center">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#1565C0]" />
              <h3 className="text-sm font-semibold text-[#0D47A1]">
                1. ข้อมูลเอกสาร & โครงการ (Document & Project)
              </h3>
            </div>
            {editRecord && (
              <span className="text-xs font-semibold bg-amber-100 text-amber-800 px-2 py-0.5 rounded">
                กำลังแก้ไขรายการ #{editRecord.no}
              </span>
            )}
          </div>
          <div className="p-6 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  วันที่ (Date) <span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full h-10 px-3 border border-gray-200 rounded-lg text-sm bg-white focus:outline-none focus:border-[#1565C0]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  ประเภทเอกสาร (Type) <span className="text-red-500">*</span>
                </label>
                <select
                  value={billType}
                  onChange={(e) => handleBillTypeChange(e.target.value as 'TAX BILL' | 'CASH BILL')}
                  className="w-full h-10 px-3 border border-gray-200 rounded-lg text-sm bg-white font-medium focus:outline-none focus:border-[#1565C0]"
                >
                  <option value="TAX BILL">TAX BILL (ใบกำกับภาษี - มี VAT 7%)</option>
                  <option value="CASH BILL">CASH BILL (บิลเงินสด/ใบเสร็จ - ไม่มี VAT)</option>
                </select>
              </div>
            </div>

            {/* Project Selector & Cost Overview Card */}
            <div className="space-y-2">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  โครงการ / ไซต์งาน (Project / Worksite) <span className="text-red-500">*</span>
                </label>
                <select
                  value={selectedProjectId}
                  onChange={(e) => setSelectedProjectId(e.target.value)}
                  className="w-full h-10 px-3 border border-gray-200 rounded-lg text-sm bg-white focus:outline-none focus:border-[#1565C0]"
                  required
                >
                  {projects.map((p) => (
                    <option key={p.projectId} value={p.projectId}>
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

              {selectedProject && projectCostSummary && (
                <div className="p-3 bg-blue-50/60 border border-blue-200/80 rounded-lg grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div>
                    <span className="text-gray-500 block text-[11px]">รหัสโครงการ</span>
                    <strong className="text-blue-900 font-mono">{selectedProject.projectCode}</strong>
                  </div>
                  <div>
                    <span className="text-gray-500 block text-[11px]">มูลค่าโครงการ</span>
                    <strong className="text-gray-900 font-mono">{formatCurrency(selectedProject.projectValue)}</strong>
                  </div>
                  <div>
                    <span className="text-gray-500 block text-[11px]">งบคงเหลือ</span>
                    <strong className="text-green-700 font-mono">{formatCurrency(projectCostSummary.remaining)}</strong>
                  </div>
                  <div>
                    <span className="text-gray-500 block text-[11px]">การใช้งบ (% Cost)</span>
                    <strong className="text-blue-900 font-mono">{projectCostSummary.pct.toFixed(1)}%</strong>
                  </div>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-medium text-gray-700">
                    ชื่อบริษัท / ผู้ขาย (Vendor) <span className="text-red-500">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setNewVendorName('');
                      setNewVendorTin('');
                      setIsAddVendorModalOpen(true);
                    }}
                    className="flex items-center gap-1 text-[11px] font-semibold text-[#1565C0] hover:text-[#0D47A1] bg-blue-50 hover:bg-blue-100 px-2 py-0.5 rounded cursor-pointer transition-colors border border-blue-200/60"
                  >
                    <Plus className="w-3 h-3" />
                    <span>+ เพิ่มผู้ขายใหม่</span>
                  </button>
                </div>
                <select
                  value={vendor}
                  onChange={(e) => handleVendorChange(e.target.value)}
                  className="w-full h-10 px-3 border border-gray-200 rounded-lg text-sm bg-white focus:outline-none focus:border-[#1565C0]"
                  required
                >
                  <option value="">-- เลือกบริษัท / ผู้ขาย --</option>
                  {masterData.vendors.map((v) => (
                    <option key={v.companyName} value={v.companyName}>
                      {v.companyName}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-amber-700 font-medium mt-1">
                  * กรณีไม่พบผู้ขายในระบบ กรุณาเพิ่มผู้ขาย
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  เลขประจำตัวผู้เสียภาษี (TIN 13 หลัก)
                </label>
                <input
                  type="text"
                  value={tin}
                  onChange={(e) => setTin(e.target.value)}
                  placeholder="13 หลัก (ดึงอัตโนมัติจากข้อมูลผู้ขาย)"
                  className="w-full h-10 px-3 border border-gray-200 rounded-lg text-sm font-mono focus:outline-none focus:border-[#1565C0]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  เลขที่เอกสาร (Doc No.) <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={docNo}
                  onChange={(e) => setDocNo(e.target.value)}
                  onBlur={handleDocNoBlur}
                  placeholder="เช่น INV-6903-001"
                  className="w-full h-10 px-3 border border-gray-200 rounded-lg text-sm font-medium focus:outline-none focus:border-[#1565C0]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">สาขา (Branch)</label>
                <input
                  type="text"
                  list="branchSuggestions"
                  value={branch}
                  onChange={(e) => setBranch(e.target.value)}
                  placeholder="เว้นว่าง = สำนักงานใหญ่ (เช่น 00000, สาขา 1)"
                  className="w-full h-10 px-3 border border-gray-200 rounded-lg text-sm bg-white focus:outline-none focus:border-[#1565C0]"
                />
                <datalist id="branchSuggestions">
                  {masterData.branches.map((b) => (
                    <option key={b} value={b} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">ลิงก์แนบใบเสร็จ (Drive)</label>
                <input
                  type="url"
                  value={attachmentUrl}
                  onChange={(e) => setAttachmentUrl(e.target.value)}
                  placeholder="https://drive.google.com/..."
                  className="w-full h-10 px-3 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-[#1565C0]"
                />
              </div>
            </div>

            {/* Duplicate warning notification */}
            {duplicateWarning && (
              <div className="p-3 bg-amber-50 border border-amber-300 rounded-lg text-xs text-amber-900 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
                <div>
                  <strong>แจ้งเตือน: ตรวจพบเลขที่เอกสารซ้ำซ้อนในระบบ</strong>
                  <p className="mt-0.5">
                    พบเอกสาร #{duplicateWarning.no} ({duplicateWarning.documentNo}) วันที่{' '}
                    {duplicateWarning.dateThai} ผู้ขาย {duplicateWarning.companyName} ยอด{' '}
                    {formatCurrency(duplicateWarning.totalAmount)}
                  </p>
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">รายละเอียดค่าใช้จ่าย</label>
              <textarea
                value={desc}
                onChange={(e) => setDesc(e.target.value)}
                rows={2}
                placeholder="ระบุรายละเอียดงาน วัสดุ หรือบริการ..."
                className="w-full p-3 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-[#1565C0]"
              />
            </div>
          </div>
        </div>

        {/* Section 2: แบ่งหมวดค่าใช้จ่าย พร้อมปุ่ม [ รวม VAT ] ในแต่ละหมวด */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-2xs overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-200 bg-[#F8FAFC] flex flex-wrap justify-between items-center gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Calculator className="w-4 h-4 text-[#1565C0]" />
                <h3 className="text-sm font-semibold text-[#0D47A1]">
                  2. แบ่งหมวดค่าใช้จ่าย (Expense Category Allocation)
                </h3>
              </div>
              <p className="text-[11px] text-gray-500 mt-0.5">
                กรอกตามใบเสร็จ หากสินค้ารวม VAT ให้กดปุ่ม{' '}
                <span className="font-semibold text-[#1565C0]">[ รวม VAT ]</span> เพื่อให้ระบบถอดภาษีและบันทึกราคาก่อน VAT ลงชีตอัตโนมัติ
              </p>
            </div>

            {/* Total Net from Allocation Header */}
            <div className="text-right">
              <span className="text-xs text-gray-500">รวมก่อน VAT:</span>{' '}
              <strong className="text-base font-mono text-[#0D47A1]">
                {formatCurrency(breakdown.netTotal)}
              </strong>
            </div>
          </div>

          <div className="p-6 space-y-4">
            {/* Informational banner */}
            <div className="p-3 bg-blue-50/70 border border-blue-200 rounded-lg flex items-center justify-between text-xs text-blue-900">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#1565C0] shrink-0" />
                <span>
                  <strong>ระบบถอด VAT อัตโนมัติ:</strong> ยอดที่บันทึกลง Google Sheets สรุปรายจ่าย
                  จะเป็นยอด <strong>ก่อน VAT</strong> เสมอตามหลักการบัญชี
                </span>
              </div>
              {breakdown.vatTotalFromInclusive > 0 && (
                <div className="text-right font-medium">
                  VAT จากหมวดที่รวม: <span className="font-mono text-emerald-700">{formatCurrency(breakdown.vatTotalFromInclusive)}</span>
                </div>
              )}
            </div>

            {/* Category Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {renderCategoryField('วัสดุหน้างาน', 'On-site Materials', catMaterials, setCatMaterials)}
              {renderCategoryField('วัสดุสิ้นเปลือง', 'Consumables', catConsumables, setCatConsumables)}
              {renderCategoryField('เครื่องมือ / อุปกรณ์', 'Tools & Equipment', catTools, setCatTools)}
              {renderCategoryField('น้ำมัน / ทางด่วน', 'Fuel & Toll Fees', catFuel, setCatFuel)}
              {renderCategoryField('ค่าเช่า / บริการ', 'Rental & Services', catRental, setCatRental)}
              {renderCategoryField('เลี้ยงรับรอง', 'Entertainment', catEntertainment, setCatEntertainment)}
              {renderCategoryField('เบ็ดเตล็ด', 'General Expenses', catGeneral, setCatGeneral)}
              {renderCategoryField('ค่าแรง', 'Labor Cost / Wages', catLabor, setCatLabor)}
              {renderCategoryField('ภาษี', 'Tax PP20/53/3', catTax, setCatTax)}
              {renderCategoryField('ส่วนลด', 'Discount', catDiscount, setCatDiscount, true)}
            </div>
          </div>
        </div>

        {/* Section 3: ยอดรวมเอกสาร (Document Totals) */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-2xs overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-200 bg-[#F8FAFC] flex flex-wrap justify-between items-center gap-3">
            <div className="flex items-center gap-2">
              <Receipt className="w-4 h-4 text-[#1565C0]" />
              <div>
                <h3 className="text-sm font-semibold text-[#0D47A1]">
                  3. ยอดรวมตามเอกสาร (Document Totals)
                </h3>
                <span className="text-[11px] text-gray-500">
                  ตรวจสอบและปรับยอดรวมตามหัวบิลใบกำกับภาษี
                </span>
              </div>
            </div>

            {/* Magic Button: ดึงยอดรวมจากหมวดค่าใช้จ่าย */}
            <button
              type="button"
              onClick={autoFillFromCategories}
              className="px-3.5 py-1.5 bg-[#EAF3FF] hover:bg-blue-100 text-[#1565C0] font-semibold text-xs rounded-lg border border-blue-200 flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#1565C0]" />
              <span>ดึงยอดรวมจากหมวดค่าใช้จ่ายอัตโนมัติ</span>
            </button>
          </div>

          <div className="p-6 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Price / Net Before VAT */}
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  ยอดก่อน VAT (Price Before VAT) <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={enteredPrice}
                  onChange={(e) => handlePriceChange(e.target.value)}
                  placeholder="0.00"
                  className="w-full h-11 px-3 border border-gray-200 rounded-lg text-base font-bold text-[#0D47A1] font-mono focus:outline-none focus:border-[#1565C0]"
                  required
                />
                <span className="text-[11px] text-gray-400 mt-1 block">
                  เทียบกับยอดจัดหมวด: {formatCurrency(breakdown.netTotal)}
                </span>
              </div>

              {/* VAT 7% */}
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  VAT 7% (Tax Amount)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={billType === 'CASH BILL' ? 0 : enteredVat}
                  disabled={billType === 'CASH BILL' || !canEditVat}
                  onChange={(e) =>
                    setEnteredVat(e.target.value === '' ? '' : parseFloat(e.target.value))
                  }
                  placeholder="0.00"
                  className={`w-full h-11 px-3 border border-gray-200 rounded-lg text-base font-bold font-mono focus:outline-none focus:border-[#1565C0] ${
                    billType === 'CASH BILL' ? 'bg-gray-100 text-gray-400' : 'text-emerald-700'
                  }`}
                />
                <span className="text-[11px] text-gray-400 mt-1 block">
                  {billType === 'CASH BILL' ? 'บิลเงินสดไม่มีภาษี VAT' : 'แก้ไขเศษสตางค์ตามหน้าบิลจริงได้'}
                </span>
              </div>

              {/* Total Amount / Price + VAT */}
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  ยอดรวมทั้งสิ้น (Total Amount / Price + VAT) <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={enteredTotalAmount}
                  onChange={(e) => handleTotalAmountChange(e.target.value)}
                  placeholder="0.00"
                  className="w-full h-11 px-3 border border-gray-200 rounded-lg text-lg font-bold text-[#0D47A1] font-mono focus:outline-none focus:border-[#1565C0]"
                  required
                />
                <span className="text-[11px] text-gray-400 mt-1 block">
                  ยอดสุทธิที่ต้องจ่ายตามใบเสร็จ
                </span>
              </div>
            </div>
          </div>
        </div>

      {/* Bottom Summary & Validation Action Panel */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-6 space-y-5">
        <div className="border-b border-gray-200 pb-3 flex flex-wrap justify-between items-center gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#0D47A1]">สรุปยอด & ตรวจสอบความถูกต้อง (Reconciliation & Save)</h3>
            <span className="text-[11px] text-gray-500">Real-time Accounting Validation - ตรวจสอบยอดจัดหมวดกับบิลก่อนบันทึก</span>
          </div>
          {isPass ? (
            <div className="inline-flex items-center gap-1.5 bg-green-100 text-green-800 font-bold px-3 py-1 rounded-full text-xs">
              <CheckCircle2 className="w-4 h-4" /> PASS ยอดจัดหมวดสมดุล
            </div>
          ) : billType === 'CASH BILL' && numEnteredTotal > 0 && Math.abs(difference) <= 0.03 ? (
            <div className="inline-flex items-center gap-1.5 bg-blue-100 text-blue-800 font-bold px-3 py-1 rounded-full text-xs">
              <CheckCircle2 className="w-4 h-4" /> EXEMPT ยกเว้นการตรวจ VAT
            </div>
          ) : (
            <div className="inline-flex items-center gap-1.5 bg-red-100 text-red-800 font-bold px-3 py-1 rounded-full text-xs">
              <XCircle className="w-4 h-4" /> NO PASS ยอดไม่ตรง ({difference.toFixed(2)} ฿)
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
          {/* Column 1: Financial Numbers Summary */}
          <div className="space-y-2 text-xs bg-[#F8FAFC] p-4 rounded-xl border border-gray-200">
            <div className="flex justify-between text-gray-600">
              <span>ยอดก่อน VAT (เป้าหมาย):</span>
              <strong className="text-gray-900 font-mono">
                {formatCurrency(numEnteredPrice > 0 ? numEnteredPrice : breakdown.netTotal)}
              </strong>
            </div>

            <div className="flex justify-between text-gray-600">
              <span>ยอดจัดหมวดรวม (ก่อน VAT):</span>
              <span className="font-semibold text-[#0D47A1] font-mono">
                {formatCurrency(breakdown.netTotal)}
              </span>
            </div>

            <div className="flex justify-between text-gray-600">
              <span>ภาษีมูลค่าเพิ่ม (VAT 7%):</span>
              <span className="font-semibold text-emerald-700 font-mono">
                {formatCurrency(numEnteredVat)}
              </span>
            </div>

            <div className="pt-2 border-t border-gray-200 flex justify-between font-bold text-sm">
              <span>ผลต่าง (Difference):</span>
              <span className={`font-mono ${isPass ? 'text-green-600' : 'text-red-600'}`}>
                {formatCurrency(difference)}
              </span>
            </div>
          </div>

          {/* Column 2: Validation Status Detail & Override */}
          <div className="space-y-2 text-xs">
            <div className="p-3 bg-blue-50/60 rounded-lg border border-blue-200/80 text-[11px] text-gray-600">
              <p className="font-semibold text-[#0D47A1] mb-1">เกณฑ์การตรวจสอบความถูกต้อง:</p>
              <p>
                {isPass
                  ? '✓ ยอดรวมหมวดค่าใช้จ่ายตรงกับราคาก่อน VAT (ผลต่าง ≤ 0.03 บาท) พร้อมบันทึกรายการ'
                  : `✗ ยอดจัดหมวดกับยอดก่อน VAT มีผลต่าง ${formatCurrency(Math.abs(difference))} (กรุณาปรับยอดจัดหมวดให้ตรงกับยอดบิล)`}
              </p>
            </div>

            {!isPass && canOverrideValidation && (
              <div className="p-3 bg-amber-50 rounded-lg border border-amber-200">
                <label className="block text-[11px] font-semibold text-amber-900 mb-1">
                  ระบุเหตุผลการอนุมัติข้อยกเว้น (Validation Override):
                </label>
                <input
                  type="text"
                  value={overrideReason}
                  onChange={(e) => setOverrideReason(e.target.value)}
                  placeholder="ระบุเหตุผลเพื่อบันทึกประวัติ Audit"
                  className="w-full h-8 px-2.5 text-xs border border-amber-300 rounded bg-white focus:outline-none focus:border-[#1565C0]"
                />
              </div>
            )}
          </div>

          {/* Column 3: Big Action Buttons */}
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => handleSubmit(false)}
              className="w-full h-12 bg-[#1565C0] hover:bg-[#0D47A1] text-white font-semibold rounded-xl text-sm shadow-md shadow-blue-500/10 transition-colors cursor-pointer flex items-center justify-center gap-2"
            >
              <Check className="w-4 h-4 stroke-[3]" />
              <span>{editRecord ? 'บันทึกการแก้ไขรายการ' : 'บันทึกรายการ (Save Expense)'}</span>
            </button>

            {!editRecord && (
              <button
                type="button"
                onClick={() => handleSubmit(true)}
                className="w-full h-10 bg-white hover:bg-gray-50 text-[#1565C0] border border-[#1565C0] font-semibold rounded-xl text-xs transition-colors cursor-pointer"
              >
                บันทึกและสร้างใหม่ (Save & New)
              </button>
            )}

            {editRecord && (
              <button
                type="button"
                onClick={onCancelEdit}
                className="w-full h-9 bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium rounded-xl text-xs transition-colors cursor-pointer"
              >
                ยกเลิกการแก้ไข
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Add Vendor Modal */}
      {isAddVendorModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6 space-y-4">
            <div className="flex justify-between items-center border-b border-gray-100 pb-3">
              <h3 className="text-base font-bold text-[#0D47A1]">เพิ่มผู้ขายใหม่ (New Vendor)</h3>
              <button
                type="button"
                onClick={() => setIsAddVendorModalOpen(false)}
                className="text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveNewVendor} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-gray-700 mb-1">
                  ชื่อบริษัท / ร้านค้าผู้ขาย <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={newVendorName}
                  onChange={(e) => setNewVendorName(e.target.value)}
                  placeholder="เช่น บจก. ปูนซิเมนต์ไทย"
                  className="w-full h-10 px-3 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-[#1565C0]"
                  required
                  autoFocus
                />
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1">
                  เลขประจำตัวผู้เสียภาษี (TIN 13 หลัก)
                </label>
                <input
                  type="text"
                  maxLength={13}
                  value={newVendorTin}
                  onChange={(e) => setNewVendorTin(e.target.value.replace(/\D/g, ''))}
                  placeholder="0105514002891 (13 หลัก)"
                  className="w-full h-10 px-3 border border-gray-200 rounded-lg text-sm font-mono focus:outline-none focus:border-[#1565C0]"
                />
                <span className="text-[10px] text-gray-400 mt-1 block">
                  ตัวเลข 13 หลัก สำหรับออกบิลและรายงานภาษี
                </span>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setIsAddVendorModalOpen(false)}
                  className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-xs font-medium cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#1565C0] hover:bg-[#0D47A1] text-white rounded-lg text-xs font-semibold cursor-pointer shadow-xs"
                >
                  บันทึกผู้ขาย
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
