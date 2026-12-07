/**
 * @fileoverview Project Master & Cost Management Service
 * Manages PROJECTS sheet, contract values, real-time budget burn rate,
 * and relational Project ID mapping in Summary sheet.
 */

var SHEET_PROJECTS = "PROJECTS";

var ProjectService = {
  /**
   * Initializes PROJECTS sheet and seeds default projects if empty
   */
  ensureProjectsSheet: function() {
    var ss = getSpreadsheet_();
    var sheet = ss.getSheetByName(SHEET_PROJECTS);
    if (!sheet) {
      sheet = ss.insertSheet(SHEET_PROJECTS);
      var headers = [
        "Project ID", "Project Code", "Project Name", "Customer", "Project Value",
        "Contract Value", "Start Date", "End Date", "Project Manager", "Project Status",
        "Description", "Created At", "Created By", "Updated At", "Updated By"
      ];
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
      sheet.getRange(1, 1, 1, headers.length).setBackground("#1565C0").setFontColor("#FFFFFF").setFontWeight("bold");
      sheet.setFrozenRows(1);
    }
    return sheet;
  },

  /**
   * Fetches all projects with real-time aggregated actual costs from Summary
   */
  getProjects: function(token) {
    if (token) AuthService.requirePermission(token, "VIEW_PROJECTS");
    var sheet = this.ensureProjectsSheet();
    var lastRow = sheet.getLastRow();
    if (lastRow < 2) return { success: true, data: [] };

    var values = sheet.getRange(2, 1, lastRow - 1, 15).getValues();

    // Read Summary sheet to aggregate actual expenses
    var ss = getSpreadsheet_();
    var summarySheet = ss.getSheetByName(SHEET_SUMMARY);
    var summaryValues = [];
    if (summarySheet && summarySheet.getLastRow() >= SUMMARY_FIRST_DATA_ROW) {
      summaryValues = summarySheet.getRange(
        SUMMARY_FIRST_DATA_ROW, 1,
        summarySheet.getLastRow() - SUMMARY_FIRST_DATA_ROW + 1,
        Math.max(summarySheet.getLastColumn(), 33)
      ).getValues();
    }

    // Build project expense aggregates
    // Col 8 (H) = Net Price, Col 9 (I) = VAT, Col 10 (J) = Gross, Col 11 (K) = Site Name, Col 33 (AG) = Project ID
    var costMap = {}; // projectId -> { net: 0, vat: 0, gross: 0, docCount: 0 }

    for (var s = 0; s < summaryValues.length; s++) {
      var row = summaryValues[s];
      var status = row[31] ? row[31].toString().trim().toUpperCase() : "ACTIVE";
      if (status === "DELETED") continue;

      var pId = row[32] ? row[32].toString().trim() : "";
      var siteName = row[10] ? row[10].toString().trim() : "";

      var net = Utils.parseNumber(row[7]);
      var vat = Utils.parseNumber(row[8]);
      var gross = Utils.parseNumber(row[9]) || (net + vat);

      // Match by Project ID (Col AG) or fallback by Site Name
      if (pId) {
        if (!costMap[pId]) costMap[pId] = { net: 0, vat: 0, gross: 0, docCount: 0 };
        costMap[pId].net += net;
        costMap[pId].vat += vat;
        costMap[pId].gross += gross;
        costMap[pId].docCount += 1;
      }
      if (siteName) {
        if (!costMap["name_" + siteName]) costMap["name_" + siteName] = { net: 0, vat: 0, gross: 0, docCount: 0 };
        costMap["name_" + siteName].net += net;
        costMap["name_" + siteName].vat += vat;
        costMap["name_" + siteName].gross += gross;
        costMap["name_" + siteName].docCount += 1;
      }
    }

    var projects = [];
    for (var i = 0; i < values.length; i++) {
      var p = values[i];
      var projectId = p[0];
      var pCode = p[1];
      var pName = p[2];
      var pValue = Utils.parseNumber(p[4]);

      // Calculate actual expense (prefer Project ID match, fallback to Site Name match)
      var agg = costMap[projectId] || costMap["name_" + pName] || { net: 0, vat: 0, gross: 0, docCount: 0 };
      var actualNet = Utils.round2(agg.net);
      var vatAmount = Utils.round2(agg.vat);
      var actualGross = Utils.round2(agg.gross);
      var remaining = Utils.round2(pValue - actualNet);
      var costPct = pValue > 0 ? Utils.round2((actualNet / pValue) * 100) : 0;

      // Status indicator based on threshold: <70% Normal, 70-89.99% Watch, 90-99.99% High, >=100% Over
      var costStatus = "NORMAL";
      if (costPct >= 100) costStatus = "OVER";
      else if (costPct >= 90) costStatus = "HIGH";
      else if (costPct >= 70) costStatus = "WATCH";

      projects.push({
        projectId: projectId,
        projectCode: pCode,
        projectName: pName,
        customer: p[3],
        projectValue: pValue,
        contractValue: Utils.parseNumber(p[5]),
        startDate: Utils.parseDateSafe(p[6]),
        endDate: Utils.parseDateSafe(p[7]),
        projectManager: p[8],
        projectStatus: p[9] || "ACTIVE",
        description: p[10],
        actualExpense: actualNet,
        vatExpense: vatAmount,
        grossExpense: actualGross,
        remainingValue: remaining,
        costPercentage: costPct,
        costStatus: costStatus,
        docCount: agg.docCount
      });
    }

    return {
      success: true,
      data: projects
    };
  },

  /**
   * Fetches detailed project metrics, category breakdown, monthly trend, and transactions
   */
  getProjectDetail: function(token, projectId) {
    if (token) AuthService.requirePermission(token, "VIEW_PROJECTS");
    var listRes = this.getProjects(token);
    if (!listRes.success) return listRes;

    var project = null;
    for (var i = 0; i < listRes.data.length; i++) {
      if (listRes.data[i].projectId === projectId) {
        project = listRes.data[i];
        break;
      }
    }

    if (!project) return { success: false, message: "ไม่พบโครงการ " + projectId };

    // Fetch related transactions
    var ss = getSpreadsheet_();
    var summarySheet = ss.getSheetByName(SHEET_SUMMARY);
    var txList = [];
    var monthlyMap = {};
    var categoryTotals = {
      "วัสดุหน้างาน": 0, "วัสดุสิ้นเปลือง": 0, "เครื่องมือ": 0, "น้ำมัน/ทางด่วน": 0,
      "ค่าเช่า/บริการ": 0, "เลี้ยงรับรอง": 0, "เบ็ดเตล็ด": 0, "ค่าแรง": 0, "ภาษี": 0, "ส่วนลด": 0
    };
    var vendorMap = {};

    if (summarySheet && summarySheet.getLastRow() >= SUMMARY_FIRST_DATA_ROW) {
      var rows = summarySheet.getRange(
        SUMMARY_FIRST_DATA_ROW, 1,
        summarySheet.getLastRow() - SUMMARY_FIRST_DATA_ROW + 1,
        Math.max(summarySheet.getLastColumn(), 33)
      ).getValues();

      for (var r = 0; r < rows.length; r++) {
        var row = rows[r];
        if (row[31] && row[31].toString().trim().toUpperCase() === "DELETED") continue;

        var rowProjectId = row[32] ? row[32].toString().trim() : "";
        var rowSiteName = row[10] ? row[10].toString().trim() : "";

        if (rowProjectId === projectId || rowSiteName === project.projectName) {
          var dateIso = Utils.parseDateSafe(row[1]);
          var price = Utils.parseNumber(row[7]);
          var vat = Utils.parseNumber(row[8]);
          var gross = Utils.parseNumber(row[9]) || (price + vat);
          var vendor = row[5] ? row[5].toString().trim() : "ไม่ระบุ";

          txList.push({
            no: row[0],
            date: dateIso,
            dateThai: Utils.formatDateThai(dateIso),
            documentNo: row[3],
            companyName: vendor,
            description: row[6],
            price: price,
            vat: vat,
            totalAmount: gross,
            billType: row[20],
            validationStatus: row[24],
            recordId: row[25] || ("LEGACY-ROW-" + (SUMMARY_FIRST_DATA_ROW + r))
          });

          // Monthly
          var monthKey = dateIso ? dateIso.substring(0, 7) : "ไม่ระบุ";
          monthlyMap[monthKey] = (monthlyMap[monthKey] || 0) + price;

          // Categories
          categoryTotals["วัสดุหน้างาน"] += Utils.parseNumber(row[11]);
          categoryTotals["วัสดุสิ้นเปลือง"] += Utils.parseNumber(row[12]);
          categoryTotals["เครื่องมือ"] += Utils.parseNumber(row[13]);
          categoryTotals["น้ำมัน/ทางด่วน"] += Utils.parseNumber(row[14]);
          categoryTotals["ค่าเช่า/บริการ"] += Utils.parseNumber(row[15]);
          categoryTotals["เลี้ยงรับรอง"] += Utils.parseNumber(row[16]);
          categoryTotals["เบ็ดเตล็ด"] += Utils.parseNumber(row[17]);
          categoryTotals["ค่าแรง"] += Utils.parseNumber(row[18]);
          categoryTotals["ภาษี"] += Utils.parseNumber(row[19]);
          categoryTotals["ส่วนลด"] += Utils.parseNumber(row[23]);

          // Vendor
          vendorMap[vendor] = (vendorMap[vendor] || 0) + price;
        }
      }
    }

    var monthlyTrend = [];
    var sortedM = Object.keys(monthlyMap).sort();
    for (var m = 0; m < sortedM.length; m++) {
      monthlyTrend.push({ month: sortedM[m], amount: Utils.round2(monthlyMap[sortedM[m]]) });
    }

    var catBreakdown = [];
    for (var c in categoryTotals) {
      var amt = Utils.round2(categoryTotals[c]);
      var pct = project.actualExpense > 0 ? Utils.round2((amt / project.actualExpense) * 100) : 0;
      catBreakdown.push({ name: c, amount: amt, percentage: pct });
    }

    var topVendors = [];
    for (var v in vendorMap) {
      topVendors.push({ vendor: v, amount: Utils.round2(vendorMap[v]) });
    }
    topVendors.sort(function(a, b) { return b.amount - a.amount; });

    return {
      success: true,
      data: {
        project: project,
        monthlyTrend: monthlyTrend,
        categoryBreakdown: catBreakdown,
        topVendors: topVendors.slice(0, 5),
        transactions: txList
      }
    };
  },

  /**
   * Creates new project
   */
  createProject: function(token, payload) {
    var sess = token ? AuthService.requirePermission(token, "CREATE_PROJECT") : { username: "ADMIN" };
    var lock = LockService.getScriptLock();
    try {
      lock.waitLock(10000);
      var sheet = this.ensureProjectsSheet();

      if (!payload.projectCode || !payload.projectName) {
        return { success: false, message: "กรุณาระบุรหัสและชื่อโครงการ" };
      }

      var codeClean = payload.projectCode.trim().toUpperCase();
      var lastRow = Math.max(sheet.getLastRow(), 1);
      if (lastRow > 1) {
        var existingCodes = sheet.getRange(2, 2, lastRow - 1, 1).getValues();
        for (var i = 0; i < existingCodes.length; i++) {
          if (existingCodes[i][0] && existingCodes[i][0].toString().trim().toUpperCase() === codeClean) {
            return { success: false, message: "มีรหัสโครงการ '" + codeClean + "' อยู่แล้วในระบบ" };
          }
        }
      }

      var newId = "PRJ-" + ("0000" + lastRow).slice(-5);
      var pValue = Utils.parseNumber(payload.projectValue);
      var nowStr = Utils.formatTimestamp(new Date());

      sheet.appendRow([
        newId, codeClean, payload.projectName.trim(), payload.customer || "",
        pValue, pValue, payload.startDate || "", payload.endDate || "",
        payload.projectManager || "", payload.projectStatus || "ACTIVE",
        payload.description || "", nowStr, sess.username, nowStr, sess.username
      ]);

      AuditService.log("CREATE_PROJECT", newId, "", null, { code: codeClean, name: payload.projectName, value: pValue });
      clearSystemCache_();

      return {
        success: true,
        message: "สร้างโครงการ '" + payload.projectName + "' สำเร็จ",
        data: { projectId: newId, projectCode: codeClean }
      };
    } catch (err) {
      return { success: false, message: "เกิดข้อผิดพลาด: " + err.message };
    } finally {
      lock.releaseLock();
    }
  },

  /**
   * Updates existing project
   */
  updateProject: function(token, projectId, payload) {
    var sess = token ? AuthService.requirePermission(token, "EDIT_PROJECT") : { username: "ADMIN" };
    var lock = LockService.getScriptLock();
    try {
      lock.waitLock(10000);
      var sheet = this.ensureProjectsSheet();
      var lastRow = sheet.getLastRow();
      if (lastRow < 2) return { success: false, message: "ไม่พบโครงการ" };

      var values = sheet.getRange(2, 1, lastRow - 1, 15).getValues();
      for (var i = 0; i < values.length; i++) {
        if (values[i][0] === projectId) {
          var rowNum = 2 + i;
          var nowStr = Utils.formatTimestamp(new Date());

          if (payload.projectName) sheet.getRange(rowNum, 3).setValue(payload.projectName.trim());
          if (payload.customer !== undefined) sheet.getRange(rowNum, 4).setValue(payload.customer.trim());
          if (payload.projectValue !== undefined) {
            var val = Utils.parseNumber(payload.projectValue);
            sheet.getRange(rowNum, 5).setValue(val);
            sheet.getRange(rowNum, 6).setValue(val);
          }
          if (payload.startDate !== undefined) sheet.getRange(rowNum, 7).setValue(payload.startDate);
          if (payload.endDate !== undefined) sheet.getRange(rowNum, 8).setValue(payload.endDate);
          if (payload.projectManager !== undefined) sheet.getRange(rowNum, 9).setValue(payload.projectManager);
          if (payload.projectStatus) sheet.getRange(rowNum, 10).setValue(payload.projectStatus);
          if (payload.description !== undefined) sheet.getRange(rowNum, 11).setValue(payload.description);

          sheet.getRange(rowNum, 14).setValue(nowStr);
          sheet.getRange(rowNum, 15).setValue(sess.username);

          AuditService.log("UPDATE_PROJECT", projectId, "", values[i], payload);
          clearSystemCache_();
          return { success: true, message: "อัปเดตข้อมูลโครงการสำเร็จ" };
        }
      }
      return { success: false, message: "ไม่พบโครงการ ID: " + projectId };
    } catch (err) {
      return { success: false, message: "เกิดข้อผิดพลาด: " + err.message };
    } finally {
      lock.releaseLock();
    }
  },

  /**
   * Maps legacy Site text in Summary Column K to a Project ID in Column AG
   */
  mapLegacySiteToProject: function(token, siteName, projectId) {
    if (token) AuthService.requirePermission(token, "MANAGE_PROJECTS");
    var ss = getSpreadsheet_();
    var sheet = ss.getSheetByName(SHEET_SUMMARY);
    if (!sheet) return { success: false, message: "ไม่พบชีต Summary" };

    var lastRow = sheet.getLastRow();
    if (lastRow < SUMMARY_FIRST_DATA_ROW) return { success: true, count: 0 };

    var numRows = lastRow - SUMMARY_FIRST_DATA_ROW + 1;
    var range = sheet.getRange(SUMMARY_FIRST_DATA_ROW, 1, numRows, 33);
    var values = range.getValues();
    var updatedCount = 0;

    for (var i = 0; i < values.length; i++) {
      var currentSite = (values[i][10] || "").toString().trim();
      var currentPid = (values[i][32] || "").toString().trim();

      if (currentSite.toLowerCase() === siteName.toLowerCase() && !currentPid) {
        sheet.getRange(SUMMARY_FIRST_DATA_ROW + i, 33).setValue(projectId);
        updatedCount++;
      }
    }

    clearSystemCache_();
    return {
      success: true,
      message: "เชื่อมโยงข้อมูลไซต์ '" + siteName + "' เข้ากับโครงการสำเร็จ " + updatedCount + " รายการ",
      count: updatedCount
    };
  }
};
