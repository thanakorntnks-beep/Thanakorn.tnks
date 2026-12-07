/**
 * @fileoverview Expense Transactions CRUD Service
 * Supports Single Invoice Amount, 3 Price Modes (BEFORE_VAT, VAT_INCLUDED, NO_VAT),
 * Manual VAT Override with Audit Logging, and relational Project ID in Column AG.
 */

var ExpenseService = {
  /**
   * Fetches expense transactions with filtering, search, and pagination
   */
  getExpenses: function(filters) {
    try {
      filters = filters || {};
      var ss = getSpreadsheet_();
      var sheet = ss.getSheetByName(SHEET_SUMMARY);
      if (!sheet) {
        return { success: false, message: "ไม่พบชีต " + SHEET_SUMMARY, data: [] };
      }

      var lastRow = sheet.getLastRow();
      if (lastRow < SUMMARY_FIRST_DATA_ROW) {
        return {
          success: true,
          data: { items: [], total: 0, page: 1, pageSize: 25, totalPages: 0 }
        };
      }

      var numRows = lastRow - SUMMARY_FIRST_DATA_ROW + 1;
      var maxCols = Math.max(sheet.getLastColumn(), 33);
      var values = sheet.getRange(SUMMARY_FIRST_DATA_ROW, 1, numRows, maxCols).getValues();

      var items = [];
      var dateFrom = filters.dateFrom || "";
      var dateTo = filters.dateTo || "";
      var docNoFilter = (filters.documentNo || "").toString().toLowerCase().trim();
      var vendorFilter = (filters.vendor || "").toString().toLowerCase().trim();
      var siteFilter = (filters.site || "").toString().toLowerCase().trim();
      var projectFilter = (filters.projectId || "").toString().trim();
      var billTypeFilter = (filters.billType || "").toString().toLowerCase().trim();
      var statusFilter = (filters.validationStatus || "").toString().toUpperCase().trim();
      var q = (filters.search || "").toString().toLowerCase().trim();
      var includeDeleted = filters.includeDeleted === true;

      for (var r = 0; r < values.length; r++) {
        var row = values[r];
        var actualRowNumber = SUMMARY_FIRST_DATA_ROW + r;

        var recordStatus = row[31] ? row[31].toString().trim().toUpperCase() : "ACTIVE";
        if (recordStatus === "DELETED" && !includeDeleted) continue;

        var recordId = row[25] ? row[25].toString().trim() : ("LEGACY-ROW-" + actualRowNumber);
        var noVal = row[0] ? row[0].toString().trim() : (r + 1).toString();
        var dateIso = Utils.parseDateSafe(row[1]);
        var dateThai = Utils.formatDateThai(dateIso);
        var tin = row[2] ? row[2].toString().trim() : "";
        var docNo = row[3] ? row[3].toString().trim() : "";
        var branch = row[4] ? row[4].toString().trim() : "";
        var company = row[5] ? row[5].toString().trim() : "";
        var desc = row[6] ? row[6].toString().trim() : "";

        var price = Utils.parseNumber(row[7]);
        var vat = Utils.parseNumber(row[8]);
        var pricePlusVat = Utils.parseNumber(row[9]);
        var site = row[10] ? row[10].toString().trim() : "";

        var onSiteMaterials = Utils.parseNumber(row[11]);
        var consumables = Utils.parseNumber(row[12]);
        var toolsEquipment = Utils.parseNumber(row[13]);
        var fuelToll = Utils.parseNumber(row[14]);
        var rentalService = Utils.parseNumber(row[15]);
        var entertainment = Utils.parseNumber(row[16]);
        var generalExpenses = Utils.parseNumber(row[17]);
        var laborCost = Utils.parseNumber(row[18]);
        var taxExpense = Utils.parseNumber(row[19]);
        var billType = row[20] ? row[20].toString().trim() : "TAX BILL";
        var totalAmount = Utils.parseNumber(row[21]);
        var difference = Utils.parseNumber(row[22]);

        var discount = Utils.parseNumber(row[23]);
        var validationStatus = row[24] ? row[24].toString().trim() : "";
        var projectId = row[32] ? row[32].toString().trim() : "";

        if (!validationStatus) {
          var allocSum = onSiteMaterials + consumables + toolsEquipment + fuelToll +
                         rentalService + entertainment + generalExpenses + laborCost + taxExpense;
          var ver = Utils.verifyFinancials(billType, price, vat, pricePlusVat || totalAmount, allocSum, discount);
          validationStatus = ver.status;
        }

        if (dateFrom && dateIso && dateIso < dateFrom) continue;
        if (dateTo && dateIso && dateIso > dateTo) continue;
        if (docNoFilter && docNo.toLowerCase().indexOf(docNoFilter) === -1) continue;
        if (vendorFilter && company.toLowerCase().indexOf(vendorFilter) === -1) continue;
        if (siteFilter && site.toLowerCase() !== siteFilter) continue;
        if (projectFilter && projectId !== projectFilter) continue;
        if (billTypeFilter && billType.toLowerCase() !== billTypeFilter) continue;
        if (statusFilter && validationStatus.toUpperCase() !== statusFilter) continue;

        if (q) {
          var matchSearch = docNo.toLowerCase().indexOf(q) !== -1 ||
                             company.toLowerCase().indexOf(q) !== -1 ||
                             desc.toLowerCase().indexOf(q) !== -1 ||
                             tin.indexOf(q) !== -1 ||
                             site.toLowerCase().indexOf(q) !== -1;
          if (!matchSearch) continue;
        }

        items.push({
          rowNumber: actualRowNumber,
          recordId: recordId,
          no: noVal,
          date: dateIso,
          dateThai: dateThai,
          tin: tin,
          documentNo: docNo,
          branch: branch,
          companyName: company,
          description: desc,
          price: price,
          vat: vat,
          pricePlusVat: pricePlusVat,
          site: site,
          projectId: projectId,
          onSiteMaterials: onSiteMaterials,
          consumables: consumables,
          toolsEquipment: toolsEquipment,
          fuelToll: fuelToll,
          rentalService: rentalService,
          entertainment: entertainment,
          generalExpenses: generalExpenses,
          laborCost: laborCost,
          taxExpense: taxExpense,
          billType: billType,
          totalAmount: totalAmount || pricePlusVat,
          difference: difference,
          discount: discount,
          validationStatus: validationStatus,
          createdAt: row[26] ? row[26].toString().trim() : "",
          createdBy: row[27] ? row[27].toString().trim() : "",
          updatedAt: row[28] ? row[28].toString().trim() : "",
          updatedBy: row[29] ? row[29].toString().trim() : "",
          attachmentUrl: row[30] ? row[30].toString().trim() : "",
          recordStatus: recordStatus
        });
      }

      var total = items.length;
      var pageSize = parseInt(filters.pageSize, 10) || 25;
      var page = parseInt(filters.page, 10) || 1;
      var totalPages = Math.ceil(total / pageSize) || 1;
      var startIndex = (page - 1) * pageSize;
      var paginatedItems = items.slice(startIndex, startIndex + pageSize);

      return {
        success: true,
        data: {
          items: paginatedItems,
          total: total,
          page: page,
          pageSize: pageSize,
          totalPages: totalPages
        }
      };
    } catch (err) {
      return { success: false, message: "เกิดข้อผิดพลาดในการดึงข้อมูล: " + err.message };
    }
  },

  /**
   * Fetches single expense detail by record ID
   */
  getExpenseById: function(recordId) {
    try {
      if (!recordId) return { success: false, message: "ไม่ระบุรหัสเอกสาร" };
      var ss = getSpreadsheet_();
      var sheet = ss.getSheetByName(SHEET_SUMMARY);
      if (!sheet) return { success: false, message: "ไม่พบชีต " + SHEET_SUMMARY };

      var lastRow = sheet.getLastRow();
      if (lastRow < SUMMARY_FIRST_DATA_ROW) return { success: false, message: "ไม่พบรายการ" };

      var numRows = lastRow - SUMMARY_FIRST_DATA_ROW + 1;
      var values = sheet.getRange(SUMMARY_FIRST_DATA_ROW, 1, numRows, 33).getValues();

      for (var i = 0; i < values.length; i++) {
        var row = values[i];
        var actualRow = SUMMARY_FIRST_DATA_ROW + i;
        var rId = row[25] ? row[25].toString().trim() : ("LEGACY-ROW-" + actualRow);

        if (rId === recordId || ("LEGACY-ROW-" + actualRow) === recordId) {
          var dateIso = Utils.parseDateSafe(row[1]);
          return {
            success: true,
            data: {
              rowNumber: actualRow,
              recordId: rId,
              no: row[0],
              date: dateIso,
              dateThai: Utils.formatDateThai(dateIso),
              tin: row[2],
              documentNo: row[3],
              branch: row[4],
              companyName: row[5],
              description: row[6],
              price: Utils.parseNumber(row[7]),
              vat: Utils.parseNumber(row[8]),
              pricePlusVat: Utils.parseNumber(row[9]),
              site: row[10],
              projectId: row[32] || "",
              onSiteMaterials: Utils.parseNumber(row[11]),
              consumables: Utils.parseNumber(row[12]),
              toolsEquipment: Utils.parseNumber(row[13]),
              fuelToll: Utils.parseNumber(row[14]),
              rentalService: Utils.parseNumber(row[15]),
              entertainment: Utils.parseNumber(row[16]),
              generalExpenses: Utils.parseNumber(row[17]),
              laborCost: Utils.parseNumber(row[18]),
              taxExpense: Utils.parseNumber(row[19]),
              billType: row[20],
              totalAmount: Utils.parseNumber(row[21]),
              difference: Utils.parseNumber(row[22]),
              discount: Utils.parseNumber(row[23]),
              validationStatus: row[24],
              createdAt: row[26],
              createdBy: row[27],
              updatedAt: row[28],
              updatedBy: row[29],
              attachmentUrl: row[30],
              recordStatus: row[31] || "ACTIVE"
            }
          };
        }
      }
      return { success: false, message: "ไม่พบรายการ" };
    } catch (err) {
      return { success: false, message: "เกิดข้อผิดพลาด: " + err.message };
    }
  },

  /**
   * Checks for duplicate Document No + Company Name
   */
  checkDuplicateDocument: function(documentNo, companyName, excludeRecordId) {
    try {
      if (!documentNo) return { success: true, isDuplicate: false };
      var docClean = documentNo.toString().trim().toLowerCase();
      var compClean = (companyName || "").toString().trim().toLowerCase();

      var ss = getSpreadsheet_();
      var sheet = ss.getSheetByName(SHEET_SUMMARY);
      if (!sheet) return { success: true, isDuplicate: false };

      var lastRow = sheet.getLastRow();
      if (lastRow < SUMMARY_FIRST_DATA_ROW) return { success: true, isDuplicate: false };

      var numRows = lastRow - SUMMARY_FIRST_DATA_ROW + 1;
      var values = sheet.getRange(SUMMARY_FIRST_DATA_ROW, 1, numRows, 32).getValues();

      for (var i = 0; i < values.length; i++) {
        var row = values[i];
        var actualRow = SUMMARY_FIRST_DATA_ROW + i;
        var rId = row[25] ? row[25].toString().trim() : ("LEGACY-ROW-" + actualRow);
        var rStatus = row[31] ? row[31].toString().trim().toUpperCase() : "ACTIVE";

        if (rStatus === "DELETED") continue;
        if (excludeRecordId && rId === excludeRecordId) continue;

        var existingDoc = (row[3] || "").toString().trim().toLowerCase();
        var existingComp = (row[5] || "").toString().trim().toLowerCase();

        if (existingDoc === docClean && (!compClean || existingComp === compClean)) {
          return {
            success: true,
            isDuplicate: true,
            duplicateRecord: {
              recordId: rId,
              no: row[0],
              date: Utils.formatDateThai(Utils.parseDateSafe(row[1])),
              documentNo: row[3],
              companyName: row[5],
              amount: row[9] || row[21]
            }
          };
        }
      }
      return { success: true, isDuplicate: false };
    } catch (e) {
      return { success: true, isDuplicate: false };
    }
  },

  /**
   * Creates a new Expense transaction with Single Invoice Amount & Smart VAT mode
   */
  createExpense: function(payload) {
    var lock = LockService.getScriptLock();
    try {
      lock.waitLock(15000);

      // Session auth if available
      var currentUser = "SYSTEM";
      if (payload.token) {
        var sess = AuthService.validateSession(payload.token);
        if (sess) currentUser = sess.username || sess.email;
      }

      if (!payload.date) return { success: false, message: "กรุณาระบุวันที่ทำรายการ" };
      if (!payload.billType) return { success: false, message: "กรุณาระบุประเภทเอกสาร" };
      if (!payload.site && !payload.projectId) return { success: false, message: "กรุณาระบุโครงการ / ไซต์งาน" };
      if (!payload.companyName) return { success: false, message: "กรุณาระบุชื่อบริษัท / ผู้ขาย" };

      // Financial calculation:
      // Category fields received from client are already BEFORE VAT.
      var allocSum = Utils.parseNumber(payload.onSiteMaterials) +
                     Utils.parseNumber(payload.consumables) +
                     Utils.parseNumber(payload.toolsEquipment) +
                     Utils.parseNumber(payload.fuelToll) +
                     Utils.parseNumber(payload.rentalService) +
                     Utils.parseNumber(payload.entertainment) +
                     Utils.parseNumber(payload.generalExpenses) +
                     Utils.parseNumber(payload.laborCost) +
                     Utils.parseNumber(payload.taxExpense);

      var discount = Utils.parseNumber(payload.discount);
      var allocatedNet = Utils.round2(allocSum - discount);

      var net = Utils.parseNumber(payload.price);
      if (net === 0 && allocatedNet > 0) {
        net = allocatedNet;
      }

      var vat = 0;
      var gross = 0;

      if (payload.billType === "CASH BILL") {
        vat = 0;
        gross = Utils.parseNumber(payload.totalAmount) || net;
      } else {
        // TAX BILL
        if (payload.vat !== undefined && payload.vat !== "") {
          vat = Utils.parseNumber(payload.vat);
        } else {
          vat = Utils.round2(net * VAT_RATE);
        }
        gross = Utils.parseNumber(payload.totalAmount) || Utils.parseNumber(payload.pricePlusVat) || Utils.round2(net + vat);
      }
      var allocDiff = Utils.round2(net - allocatedNet);

      var validationStatus = "PASS";
      if (Math.abs(allocDiff) > VALIDATION_TOLERANCE) {
        if (!payload.allowValidationOverride) {
          return {
            success: false,
            message: "ยอดจัดหมวดค่าใช้จ่าย (" + allocatedNet.toFixed(2) + " ฿) ไม่ตรงกับราคาก่อน VAT (" + net.toFixed(2) + " ฿) ผลต่าง " + allocDiff.toFixed(2) + " บาท",
            difference: allocDiff
          };
        }
        validationStatus = "NO PASS";
        AuditService.log("VALIDATION_OVERRIDE", "", payload.documentNo, null, {
          reason: payload.overrideReason || "อนุมัติข้อยกเว้นยอดไม่ตรง",
          diff: allocDiff
        });
      }

      // Check duplicates
      if (payload.documentNo && !payload.allowDuplicate) {
        var dupCheck = this.checkDuplicateDocument(payload.documentNo, payload.companyName);
        if (dupCheck.isDuplicate) {
          return {
            success: false,
            isDuplicate: true,
            duplicateRecord: dupCheck.duplicateRecord,
            message: "พบเลขที่เอกสาร '" + payload.documentNo + "' ซ้ำซ้อนในระบบ"
          };
        }
      }

      // Log Manual VAT Override if applied
      if (payload.manualVatOverride) {
        AuditService.log("VAT_OVERRIDE", "", payload.documentNo, null, {
          vatAmount: vat,
          reason: payload.vatOverrideReason || "ปรับ VAT เองตามหน้าบิลจริง"
        });
      }

      var ss = getSpreadsheet_();
      var sheet = ss.getSheetByName(SHEET_SUMMARY);
      if (!sheet) return { success: false, message: "ไม่พบชีต " + SHEET_SUMMARY };

      var lastRow = sheet.getLastRow();
      var nextRow = Math.max(lastRow + 1, SUMMARY_FIRST_DATA_ROW);

      var nextNo = 1;
      if (lastRow >= SUMMARY_FIRST_DATA_ROW) {
        var existingNos = sheet.getRange(SUMMARY_FIRST_DATA_ROW, 1, lastRow - SUMMARY_FIRST_DATA_ROW + 1, 1).getValues();
        for (var n = existingNos.length - 1; n >= 0; n--) {
          var val = parseInt(existingNos[n][0], 10);
          if (!isNaN(val) && val >= nextNo) nextNo = val + 1;
        }
      }

      var recordId = Utils.generateRecordId();
      var nowStr = Utils.formatTimestamp(new Date());
      var dateObj = new Date(payload.date + "T12:00:00");

      var siteDisplay = payload.site || payload.projectName || "";
      var projectId = payload.projectId || "";

      var formatLeadingZero_ = function(val) {
        if (val === null || val === undefined) return "";
        var str = String(val).trim();
        if (str.length > 0 && str.charAt(0) === '0' && str.charAt(0) !== "'") {
          return "'" + str;
        }
        return str;
      };

      var branchVal = (payload.branch && String(payload.branch).trim()) ? String(payload.branch).trim() : "สำนักงานใหญ่";
      branchVal = formatLeadingZero_(branchVal);
      var tinVal = formatLeadingZero_(payload.tin || "");
      var docNoVal = formatLeadingZero_(payload.documentNo || "");

      // 33-column row
      var newRow = [
        nextNo,                               // A: No.
        dateObj,                              // B: Date
        tinVal,                               // C: TIN
        docNoVal,                             // D: Doc No
        branchVal,                            // E: Branch
        payload.companyName || "",            // F: Company
        payload.description || "",            // G: Description
        net,                                  // H: Price (Net)
        vat,                                  // I: VAT 7%
        gross,                                // J: Price + VAT
        siteDisplay,                          // K: Site / Worksite
        Utils.parseNumber(payload.onSiteMaterials), // L
        Utils.parseNumber(payload.consumables),     // M
        Utils.parseNumber(payload.toolsEquipment),  // N
        Utils.parseNumber(payload.fuelToll),        // O
        Utils.parseNumber(payload.rentalService),   // P
        Utils.parseNumber(payload.entertainment),   // Q
        Utils.parseNumber(payload.generalExpenses), // R
        Utils.parseNumber(payload.laborCost),       // S
        Utils.parseNumber(payload.taxExpense),      // T
        payload.billType,                     // U: Bill Type
        gross,                                // V: Total Amount
        allocDiff,                            // W: Difference
        discount,                             // X: Discount
        validationStatus,                     // Y: Validation Status
        recordId,                             // Z: Record ID
        nowStr,                               // AA: Created At
        currentUser,                          // AB: Created By
        nowStr,                               // AC: Updated At
        currentUser,                          // AD: Updated By
        payload.attachmentUrl || "",          // AE: Attachment URL
        "ACTIVE",                             // AF: Record Status
        projectId                             // AG: Project ID (Relational)
      ];

      sheet.getRange(nextRow, 1, 1, 33).setValues([newRow]);

      AuditService.log("CREATE", recordId, payload.documentNo, null, {
        no: nextNo,
        doc: payload.documentNo,
        company: payload.companyName,
        net: net,
        vat: vat,
        gross: gross,
        project: projectId
      });

      clearSystemCache_();

      return {
        success: true,
        message: "บันทึกรายการสำเร็จ (เลขที่ " + nextNo + ")",
        data: {
          recordId: recordId,
          rowNumber: nextRow,
          no: nextNo,
          documentNo: payload.documentNo,
          net: net,
          vat: vat,
          gross: gross,
          validationStatus: validationStatus
        }
      };
    } catch (err) {
      return { success: false, message: "เกิดข้อผิดพลาดในการบันทึก: " + err.message };
    } finally {
      lock.releaseLock();
    }
  },

  /**
   * Updates an existing Expense transaction
   */
  updateExpense: function(recordId, payload) {
    if (!recordId) return { success: false, message: "ไม่ระบุรหัสเอกสาร" };
    var lock = LockService.getScriptLock();
    try {
      lock.waitLock(15000);

      var currentUser = "SYSTEM";
      if (payload.token) {
        var sess = AuthService.validateSession(payload.token);
        if (sess) currentUser = sess.username || sess.email;
      }

      var ss = getSpreadsheet_();
      var sheet = ss.getSheetByName(SHEET_SUMMARY);
      if (!sheet) return { success: false, message: "ไม่พบชีต Summary" };

      var lastRow = sheet.getLastRow();
      if (lastRow < SUMMARY_FIRST_DATA_ROW) return { success: false, message: "ไม่พบข้อมูล" };

      var numRows = lastRow - SUMMARY_FIRST_DATA_ROW + 1;
      var values = sheet.getRange(SUMMARY_FIRST_DATA_ROW, 1, numRows, 33).getValues();

      var targetRow = -1;
      var cur = null;

      for (var i = 0; i < values.length; i++) {
        var r = values[i];
        var actualRow = SUMMARY_FIRST_DATA_ROW + i;
        var rId = r[25] ? r[25].toString().trim() : ("LEGACY-ROW-" + actualRow);

        if (rId === recordId || ("LEGACY-ROW-" + actualRow) === recordId) {
          targetRow = actualRow;
          cur = r;
          break;
        }
      }

      if (targetRow === -1) return { success: false, message: "ไม่พบรายการที่ต้องการแก้ไข" };

      var allocSum = Utils.parseNumber(payload.onSiteMaterials) +
                     Utils.parseNumber(payload.consumables) +
                     Utils.parseNumber(payload.toolsEquipment) +
                     Utils.parseNumber(payload.fuelToll) +
                     Utils.parseNumber(payload.rentalService) +
                     Utils.parseNumber(payload.entertainment) +
                     Utils.parseNumber(payload.generalExpenses) +
                     Utils.parseNumber(payload.laborCost) +
                     Utils.parseNumber(payload.taxExpense);

      var discount = Utils.parseNumber(payload.discount);
      var allocatedNet = Utils.round2(allocSum - discount);

      var net = Utils.parseNumber(payload.price);
      if (net === 0 && allocatedNet > 0) {
        net = allocatedNet;
      }

      var vat = 0;
      var gross = 0;

      if (payload.billType === "CASH BILL") {
        vat = 0;
        gross = Utils.parseNumber(payload.totalAmount) || net;
      } else {
        if (payload.vat !== undefined && payload.vat !== "") {
          vat = Utils.parseNumber(payload.vat);
        } else {
          vat = Utils.round2(net * VAT_RATE);
        }
        gross = Utils.parseNumber(payload.totalAmount) || Utils.parseNumber(payload.pricePlusVat) || Utils.round2(net + vat);
      }
      var allocatedNet = Utils.round2(allocSum - discount);
      var allocDiff = Utils.round2(net - allocatedNet);

      var validationStatus = Math.abs(allocDiff) <= VALIDATION_TOLERANCE ? "PASS" : "NO PASS";

      var nowStr = Utils.formatTimestamp(new Date());
      var dateObj = new Date(payload.date + "T12:00:00");

      var branchVal = (payload.branch && String(payload.branch).trim()) ? String(payload.branch).trim() : (cur[4] || "สำนักงานใหญ่");
      branchVal = formatLeadingZero_(branchVal);
      var tinVal = formatLeadingZero_(payload.tin || cur[2] || "");
      var docNoVal = formatLeadingZero_(payload.documentNo || cur[3] || "");

      var updatedRow = [
        cur[0], dateObj, tinVal, docNoVal, branchVal,
        payload.companyName || "", payload.description || "", net, vat, gross,
        payload.site || cur[10],
        Utils.parseNumber(payload.onSiteMaterials), Utils.parseNumber(payload.consumables),
        Utils.parseNumber(payload.toolsEquipment), Utils.parseNumber(payload.fuelToll),
        Utils.parseNumber(payload.rentalService), Utils.parseNumber(payload.entertainment),
        Utils.parseNumber(payload.generalExpenses), Utils.parseNumber(payload.laborCost),
        Utils.parseNumber(payload.taxExpense), payload.billType, gross, allocDiff, discount,
        validationStatus, cur[25] || recordId, cur[26] || nowStr, cur[27] || currentUser,
        nowStr, currentUser, payload.attachmentUrl || cur[30] || "", "ACTIVE",
        payload.projectId || cur[32] || ""
      ];

      sheet.getRange(targetRow, 1, 1, 33).setValues([updatedRow]);

      AuditService.log("UPDATE", recordId, payload.documentNo, { doc: cur[3], gross: cur[9] }, { doc: payload.documentNo, gross: gross, validation: validationStatus });
      clearSystemCache_();

      return { success: true, message: "อัปเดตรายการสำเร็จ", data: { recordId: recordId, validationStatus: validationStatus } };
    } catch (err) {
      return { success: false, message: "เกิดข้อผิดพลาด: " + err.message };
    } finally {
      lock.releaseLock();
    }
  },

  deleteExpense: function(recordId) {
    return this.setRecordStatus_(recordId, "DELETED", "DELETE");
  },

  restoreExpense: function(recordId) {
    return this.setRecordStatus_(recordId, "ACTIVE", "RESTORE");
  },

  setRecordStatus_: function(recordId, newStatus, actionName) {
    if (!recordId) return { success: false, message: "ไม่ระบุรหัสเอกสาร" };
    var lock = LockService.getScriptLock();
    try {
      lock.waitLock(10000);
      var ss = getSpreadsheet_();
      var sheet = ss.getSheetByName(SHEET_SUMMARY);
      if (!sheet) return { success: false, message: "ไม่พบชีต Summary" };

      var lastRow = sheet.getLastRow();
      if (lastRow < SUMMARY_FIRST_DATA_ROW) return { success: false, message: "ไม่พบข้อมูล" };

      var numRows = lastRow - SUMMARY_FIRST_DATA_ROW + 1;
      var values = sheet.getRange(SUMMARY_FIRST_DATA_ROW, 1, numRows, 32).getValues();

      for (var i = 0; i < values.length; i++) {
        var row = values[i];
        var actualRow = SUMMARY_FIRST_DATA_ROW + i;
        var rId = row[25] ? row[25].toString().trim() : ("LEGACY-ROW-" + actualRow);

        if (rId === recordId || ("LEGACY-ROW-" + actualRow) === recordId) {
          var nowStr = Utils.formatTimestamp(new Date());
          sheet.getRange(actualRow, 29).setValue(nowStr);
          sheet.getRange(actualRow, 32).setValue(newStatus);

          AuditService.log(actionName, rId, row[3], { status: row[31] }, { status: newStatus });
          clearSystemCache_();
          return { success: true, message: actionName === "DELETE" ? "ลบรายการเรียบร้อย (Soft Delete)" : "กู้คืนรายการเรียบร้อย" };
        }
      }
      return { success: false, message: "ไม่พบรายการ" };
    } catch (err) {
      return { success: false, message: "เกิดข้อผิดพลาด: " + err.message };
    } finally {
      lock.releaseLock();
    }
  }
};
