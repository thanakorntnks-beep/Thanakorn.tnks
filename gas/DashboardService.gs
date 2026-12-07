/**
 * @fileoverview Dashboard, Reports, and Data Quality Analytics Service
 * High-performance array-based aggregations with Project Overview & Cost Metrics
 */

var DashboardService = {
  /**
   * Calculates dashboard KPIs, Project metrics, and chart data
   */
  getDashboardData: function(filters) {
    try {
      filters = filters || {};
      var ss = getSpreadsheet_();
      var sheet = ss.getSheetByName(SHEET_SUMMARY);
      if (!sheet) return { success: false, message: "ไม่พบชีต " + SHEET_SUMMARY, data: null };

      var lastRow = sheet.getLastRow();
      var numRows = lastRow >= SUMMARY_FIRST_DATA_ROW ? (lastRow - SUMMARY_FIRST_DATA_ROW + 1) : 0;
      var values = numRows > 0 ? sheet.getRange(SUMMARY_FIRST_DATA_ROW, 1, numRows, 33).getValues() : [];

      var dateFrom = filters.dateFrom || "";
      var dateTo = filters.dateTo || "";
      var siteFilter = (filters.site || "").toLowerCase().trim();
      var projectFilter = (filters.projectId || "").trim();
      var billTypeFilter = (filters.billType || "").toLowerCase().trim();

      var totalGross = 0;
      var totalNet = 0;
      var totalVat = 0;
      var docCount = 0;
      var taxBillCount = 0;
      var cashBillCount = 0;
      var taxBillAmount = 0;
      var cashBillAmount = 0;

      var siteMap = {};
      var vendorMap = {};
      var monthlyMap = {};

      var categoryTotals = {
        "วัสดุหน้างาน": 0, "วัสดุสิ้นเปลือง": 0, "เครื่องมือ/อุปกรณ์": 0, "น้ำมัน/ทางด่วน": 0,
        "ค่าเช่า/บริการ": 0, "เลี้ยงรับรอง": 0, "เบ็ดเตล็ด": 0, "ค่าแรง": 0, "ภาษี": 0, "ส่วนลด": 0
      };

      for (var i = 0; i < values.length; i++) {
        var row = values[i];
        var status = row[31] ? row[31].toString().trim().toUpperCase() : "ACTIVE";
        if (status === "DELETED") continue;

        var dateIso = Utils.parseDateSafe(row[1]);
        var company = row[5] ? row[5].toString().trim() : "";
        var site = row[10] ? row[10].toString().trim() : "ไม่ระบุไซต์";
        var rowProjectId = row[32] ? row[32].toString().trim() : "";
        var billType = row[20] ? row[20].toString().trim().toUpperCase() : "TAX BILL";

        // Filtering
        if (dateFrom && dateIso && dateIso < dateFrom) continue;
        if (dateTo && dateIso && dateIso > dateTo) continue;
        if (siteFilter && site.toLowerCase() !== siteFilter) continue;
        if (projectFilter && rowProjectId !== projectFilter && site.toLowerCase() !== projectFilter.toLowerCase()) continue;
        if (billTypeFilter && billType.toLowerCase() !== billTypeFilter) continue;

        docCount++;
        var price = Utils.parseNumber(row[7]);
        var vat = Utils.parseNumber(row[8]);
        var gross = Utils.parseNumber(row[9]) || (price + vat);

        totalNet += price;
        totalVat += vat;
        totalGross += gross;

        if (billType === "TAX BILL") {
          taxBillCount++;
          taxBillAmount += gross;
        } else {
          cashBillCount++;
          cashBillAmount += gross;
        }

        siteMap[site] = (siteMap[site] || 0) + gross;
        if (company) vendorMap[company] = (vendorMap[company] || 0) + gross;

        var monthKey = dateIso ? dateIso.substring(0, 7) : "ไม่ระบุเดือน";
        if (!monthlyMap[monthKey]) monthlyMap[monthKey] = { gross: 0, net: 0, vat: 0, count: 0 };
        monthlyMap[monthKey].gross += gross;
        monthlyMap[monthKey].net += price;
        monthlyMap[monthKey].vat += vat;
        monthlyMap[monthKey].count += 1;

        categoryTotals["วัสดุหน้างาน"] += Utils.parseNumber(row[11]);
        categoryTotals["วัสดุสิ้นเปลือง"] += Utils.parseNumber(row[12]);
        categoryTotals["เครื่องมือ/อุปกรณ์"] += Utils.parseNumber(row[13]);
        categoryTotals["น้ำมัน/ทางด่วน"] += Utils.parseNumber(row[14]);
        categoryTotals["ค่าเช่า/บริการ"] += Utils.parseNumber(row[15]);
        categoryTotals["เลี้ยงรับรอง"] += Utils.parseNumber(row[16]);
        categoryTotals["เบ็ดเตล็ด"] += Utils.parseNumber(row[17]);
        categoryTotals["ค่าแรง"] += Utils.parseNumber(row[18]);
        categoryTotals["ภาษี"] += Utils.parseNumber(row[19]);
        categoryTotals["ส่วนลด"] += Utils.parseNumber(row[23]);
      }

      var avgPerDoc = docCount > 0 ? (totalGross / docCount) : 0;
      var monthlyTrend = [];
      var sortedMonths = Object.keys(monthlyMap).sort();
      for (var m = 0; m < sortedMonths.length; m++) {
        var k = sortedMonths[m];
        monthlyTrend.push({
          month: k,
          gross: Utils.round2(monthlyMap[k].gross),
          net: Utils.round2(monthlyMap[k].net),
          vat: Utils.round2(monthlyMap[k].vat),
          count: monthlyMap[k].count
        });
      }

      var siteExpenses = [];
      for (var sName in siteMap) siteExpenses.push({ site: sName, amount: Utils.round2(siteMap[sName]) });
      siteExpenses.sort(function(a, b) { return b.amount - a.amount; });

      var vendorExpenses = [];
      for (var vName in vendorMap) vendorExpenses.push({ vendor: vName, amount: Utils.round2(vendorMap[vName]) });
      vendorExpenses.sort(function(a, b) { return b.amount - a.amount; });

      var categoriesList = [];
      for (var catName in categoryTotals) {
        categoriesList.push({ name: catName, amount: Utils.round2(categoryTotals[catName]) });
      }

      // Fetch Project Cost Overview
      var projectRes = ProjectService.getProjects(null);
      var projectList = projectRes.success ? projectRes.data : [];

      var totalProjectValue = 0;
      var totalActualProjectCost = 0;
      var activeProjectsCount = 0;

      for (var p = 0; p < projectList.length; p++) {
        var prj = projectList[p];
        if (prj.projectStatus === "ACTIVE") {
          activeProjectsCount++;
          totalProjectValue += prj.projectValue;
          totalActualProjectCost += prj.actualExpense;
        }
      }

      var remainingProjectValue = Utils.round2(totalProjectValue - totalActualProjectCost);
      var avgProjectCostPct = totalProjectValue > 0 ? Utils.round2((totalActualProjectCost / totalProjectValue) * 100) : 0;

      return {
        success: true,
        data: {
          kpi: {
            totalGross: Utils.round2(totalGross),
            totalNet: Utils.round2(totalNet),
            totalVat: Utils.round2(totalVat),
            docCount: docCount,
            avgPerDoc: Utils.round2(avgPerDoc),
            taxBillCount: taxBillCount,
            cashBillCount: cashBillCount,
            taxBillAmount: Utils.round2(taxBillAmount),
            cashBillAmount: Utils.round2(cashBillAmount),
            uniqueSitesCount: Object.keys(siteMap).length,
            uniqueVendorsCount: Object.keys(vendorMap).length,
            // Project Overview KPIs
            totalProjectValue: totalProjectValue,
            actualProjectCost: totalActualProjectCost,
            remainingProjectValue: remainingProjectValue,
            avgProjectCostPct: avgProjectCostPct,
            activeProjectsCount: activeProjectsCount
          },
          projectPerformance: projectList,
          charts: {
            monthlyTrend: monthlyTrend,
            bySite: siteExpenses,
            byCategory: categoriesList,
            topVendors: vendorExpenses.slice(0, 10),
            billTypeDistribution: [
              { type: "TAX BILL", count: taxBillCount, amount: Utils.round2(taxBillAmount) },
              { type: "CASH BILL", count: cashBillCount, amount: Utils.round2(cashBillAmount) }
            ]
          }
        }
      };
    } catch (err) {
      return { success: false, message: "เกิดข้อผิดพลาดในการคำนวณแดชบอร์ด: " + err.message };
    }
  },

  getReports: function(filters) {
    try {
      filters = filters || {};
      var ss = getSpreadsheet_();
      var sheet = ss.getSheetByName(SHEET_SUMMARY);
      if (!sheet) return { success: false, message: "ไม่พบชีต " + SHEET_SUMMARY };

      var lastRow = sheet.getLastRow();
      if (lastRow < SUMMARY_FIRST_DATA_ROW) {
        return { success: true, data: { siteReport: [], categoryReport: [], vendorReport: [], vatReport: [] } };
      }

      var numRows = lastRow - SUMMARY_FIRST_DATA_ROW + 1;
      var values = sheet.getRange(SUMMARY_FIRST_DATA_ROW, 1, numRows, 33).getValues();

      var dateFrom = filters.dateFrom || "";
      var dateTo = filters.dateTo || "";
      var siteFilter = (filters.site || "").toLowerCase().trim();
      var projectFilter = (filters.projectId || "").trim();

      var siteMap = {};
      var vendorMap = {};
      var vatList = [];
      var categoryTotals = {
        "วัสดุหน้างาน": 0, "วัสดุสิ้นเปลือง": 0, "เครื่องมือ/อุปกรณ์": 0, "น้ำมัน/ทางด่วน": 0,
        "ค่าเช่า/บริการ": 0, "เลี้ยงรับรอง": 0, "เบ็ดเตล็ด": 0, "ค่าแรง": 0, "ภาษี": 0, "ส่วนลด": 0
      };

      for (var i = 0; i < values.length; i++) {
        var row = values[i];
        if (row[31] && row[31].toString().trim().toUpperCase() === "DELETED") continue;

        var dateIso = Utils.parseDateSafe(row[1]);
        var site = row[10] ? row[10].toString().trim() : "ไม่ระบุไซต์";
        var rowProjectId = row[32] ? row[32].toString().trim() : "";
        var company = row[5] ? row[5].toString().trim() : "ไม่ระบุบริษัท";

        if (dateFrom && dateIso && dateIso < dateFrom) continue;
        if (dateTo && dateIso && dateIso > dateTo) continue;
        if (siteFilter && site.toLowerCase() !== siteFilter) continue;
        if (projectFilter && rowProjectId !== projectFilter) continue;

        var price = Utils.parseNumber(row[7]);
        var vat = Utils.parseNumber(row[8]);
        var gross = Utils.parseNumber(row[9]) || (price + vat);

        if (!siteMap[site]) siteMap[site] = { site: site, net: 0, vat: 0, gross: 0, count: 0 };
        siteMap[site].net += price;
        siteMap[site].vat += vat;
        siteMap[site].gross += gross;
        siteMap[site].count += 1;

        if (!vendorMap[company]) vendorMap[company] = { vendor: company, net: 0, vat: 0, gross: 0, count: 0 };
        vendorMap[company].net += price;
        vendorMap[company].vat += vat;
        vendorMap[company].gross += gross;
        vendorMap[company].count += 1;

        categoryTotals["วัสดุหน้างาน"] += Utils.parseNumber(row[11]);
        categoryTotals["วัสดุสิ้นเปลือง"] += Utils.parseNumber(row[12]);
        categoryTotals["เครื่องมือ/อุปกรณ์"] += Utils.parseNumber(row[13]);
        categoryTotals["น้ำมัน/ทางด่วน"] += Utils.parseNumber(row[14]);
        categoryTotals["ค่าเช่า/บริการ"] += Utils.parseNumber(row[15]);
        categoryTotals["เลี้ยงรับรอง"] += Utils.parseNumber(row[16]);
        categoryTotals["เบ็ดเตล็ด"] += Utils.parseNumber(row[17]);
        categoryTotals["ค่าแรง"] += Utils.parseNumber(row[18]);
        categoryTotals["ภาษี"] += Utils.parseNumber(row[19]);
        categoryTotals["ส่วนลด"] += Utils.parseNumber(row[23]);

        var billType = row[20] ? row[20].toString().trim().toUpperCase() : "";
        if (billType === "TAX BILL" || vat > 0) {
          vatList.push({
            date: Utils.formatDateThai(dateIso),
            tin: row[2] || "-",
            documentNo: row[3] || "-",
            company: company,
            net: Utils.round2(price),
            vat: Utils.round2(vat),
            gross: Utils.round2(gross)
          });
        }
      }

      var siteReport = [];
      for (var s in siteMap) siteReport.push(siteMap[s]);
      siteReport.sort(function(a, b) { return b.gross - a.gross; });

      var vendorReport = [];
      for (var v in vendorMap) vendorReport.push(vendorMap[v]);
      vendorReport.sort(function(a, b) { return b.gross - a.gross; });

      var categoryReport = [];
      for (var c in categoryTotals) categoryReport.push({ category: c, amount: Utils.round2(categoryTotals[c]) });

      return {
        success: true,
        data: { siteReport: siteReport, vendorReport: vendorReport, categoryReport: categoryReport, vatReport: vatList }
      };
    } catch (err) {
      return { success: false, message: "สร้างรายงานไม่สำเร็จ: " + err.message };
    }
  },

  getDataQualityIssues: function() {
    try {
      var ss = getSpreadsheet_();
      var sheet = ss.getSheetByName(SHEET_SUMMARY);
      if (!sheet) return { success: false, message: "ไม่พบชีต " + SHEET_SUMMARY, data: [] };

      var lastRow = sheet.getLastRow();
      if (lastRow < SUMMARY_FIRST_DATA_ROW) return { success: true, data: [] };

      var numRows = lastRow - SUMMARY_FIRST_DATA_ROW + 1;
      var values = sheet.getRange(SUMMARY_FIRST_DATA_ROW, 1, numRows, 33).getValues();

      var issues = [];
      var docMap = {};

      for (var i = 0; i < values.length; i++) {
        var row = values[i];
        var actualRow = SUMMARY_FIRST_DATA_ROW + i;
        if (row[31] && row[31].toString().trim().toUpperCase() === "DELETED") continue;

        var recordId = row[25] ? row[25].toString().trim() : ("LEGACY-ROW-" + actualRow);
        var no = row[0] || (i + 1);
        var dateIso = Utils.parseDateSafe(row[1]);
        var tin = row[2] ? row[2].toString().trim() : "";
        var docNo = row[3] ? row[3].toString().trim() : "";
        var company = row[5] ? row[5].toString().trim() : "";
        var price = Utils.parseNumber(row[7]);
        var vat = Utils.parseNumber(row[8]);
        var pricePlusVat = Utils.parseNumber(row[9]) || Utils.parseNumber(row[21]);
        var site = row[10] ? row[10].toString().trim() : "";
        var billType = row[20] ? row[20].toString().trim().toUpperCase() : "";
        var discount = Utils.parseNumber(row[23]);

        var allocSum = Utils.parseNumber(row[11]) + Utils.parseNumber(row[12]) + Utils.parseNumber(row[13]) +
                       Utils.parseNumber(row[14]) + Utils.parseNumber(row[15]) + Utils.parseNumber(row[16]) +
                       Utils.parseNumber(row[17]) + Utils.parseNumber(row[18]) + Utils.parseNumber(row[19]);

        if (!dateIso) {
          issues.push({
            issueType: "วันที่ไม่สมบูรณ์ (Missing Date)",
            no: no, rowNumber: actualRow, date: "-", documentNo: docNo || "-", company: company || "-",
            amount: pricePlusVat, problem: "ช่องวันที่ว่างเปล่า หรือรูปแบบวันที่ไม่สามารถระบุได้",
            suggestedAction: "เปิดรายการและเลือกวันที่ที่ถูกต้อง", recordId: recordId
          });
        }

        if (!docNo) {
          issues.push({
            issueType: "ไม่มีเลขที่เอกสาร (Missing Doc No)",
            no: no, rowNumber: actualRow, date: Utils.formatDateThai(dateIso), documentNo: "(ว่าง)", company: company || "-",
            amount: pricePlusVat, problem: "ไม่ได้ระบุเลขที่บิลหรือใบกำกับภาษี", suggestedAction: "ระบุเลขที่เอกสาร", recordId: recordId
          });
        }

        if (billType === "TAX BILL") {
          if (!tin) {
            issues.push({
              issueType: "ไม่มีเลขประจำตัวผู้เสียภาษี (Missing Tax ID)",
              no: no, rowNumber: actualRow, date: Utils.formatDateThai(dateIso), documentNo: docNo || "-", company: company || "-",
              amount: pricePlusVat, problem: "เป็นใบกำกับภาษีแต่ไม่มีเลขประจำตัวผู้เสียภาษี 13 หลัก",
              suggestedAction: "กรอกเลขประจำตัวผู้เสียภาษีของผู้ขาย", recordId: recordId
            });
          }

          var expectedGross = Utils.round2(price + vat);
          var grossDiff = Math.abs(pricePlusVat - expectedGross);
          if (grossDiff > VALIDATION_TOLERANCE) {
            issues.push({
              issueType: "ยอดรวม VAT ไม่ตรงยอดรวมเอกสาร (Tax Mismatch)",
              no: no, rowNumber: actualRow, date: Utils.formatDateThai(dateIso), documentNo: docNo || "-", company: company || "-",
              amount: pricePlusVat, problem: "ยอดก่อน VAT (" + price + ") + VAT (" + vat + ") ไม่ตรงกับยอดรวมเอกสาร (" + pricePlusVat + ") ผลต่าง " + grossDiff.toFixed(2),
              suggestedAction: "ตรวจสอบและแก้ไขยอดเงินให้สอดคล้องกัน", recordId: recordId
            });
          }
        }

        if (allocSum > 0 || price > 0) {
          var expectedPrice = Utils.round2(allocSum - discount);
          var allocDiff = Math.abs(price - expectedPrice);
          if (allocDiff > VALIDATION_TOLERANCE) {
            issues.push({
              issueType: "ยอดปันส่วนหมวดไม่ตรงยอดเงิน (Allocation Mismatch)",
              no: no, rowNumber: actualRow, date: Utils.formatDateThai(dateIso), documentNo: docNo || "-", company: company || "-",
              amount: price, problem: "ผลรวมหมวดค่าใช้จ่าย (" + allocSum + ") หักส่วนลด ไม่เท่ากับยอดก่อน VAT (" + price + ") ผลต่าง " + allocDiff.toFixed(2),
              suggestedAction: "ปรับปรุงยอดปันส่วนในแต่ละหมวดให้ถูกต้อง", recordId: recordId
            });
          }
        }

        if (docNo) {
          var key = docNo.toLowerCase();
          if (!docMap[key]) docMap[key] = [];
          docMap[key].push({ no: no, rowNumber: actualRow, dateIso: dateIso, company: company, amount: pricePlusVat, recordId: recordId });
        }
      }

      for (var dKey in docMap) {
        if (docMap[dKey].length > 1) {
          var dups = docMap[dKey];
          for (var k = 0; k < dups.length; k++) {
            issues.push({
              issueType: "เลขที่เอกสารซ้ำซ้อน (Duplicate Doc No)",
              no: dups[k].no, rowNumber: dups[k].rowNumber, date: Utils.formatDateThai(dups[k].dateIso),
              documentNo: dKey.toUpperCase(), company: dups[k].company || "-", amount: dups[k].amount,
              problem: "พบเลขที่เอกสารนี้ซ้ำกัน " + dups.length + " รายการในระบบ",
              suggestedAction: "ตรวจสอบว่าเป็นรายการซ้ำซ้อนหรือไม่", recordId: dups[k].recordId
            });
          }
        }
      }

      return { success: true, data: issues };
    } catch (err) {
      return { success: false, message: "เกิดข้อผิดพลาดในการตรวจสอบคุณภาพข้อมูล: " + err.message };
    }
  }
};
