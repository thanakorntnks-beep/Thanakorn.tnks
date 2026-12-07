/**
 * @fileoverview Master Data Management Service
 * Reads and manages Vendors (Col A:B), Sites (Col C), Bill Types (Col D), Branches (Col E)
 * Strictly isolates columns H:K!
 */

var MasterDataService = {
  /**
   * Fetches all master data lists with CacheService optimization
   */
  getMasterData: function() {
    try {
      var cache = CacheService.getScriptCache();
      var cached = cache.get("master_data");
      if (cached) {
        return {
          success: true,
          data: JSON.parse(cached),
          fromCache: true
        };
      }

      var ss = getSpreadsheet_();
      var sheet = ss.getSheetByName(SHEET_DATA);
      if (!sheet) {
        return {
          success: false,
          message: "ไม่พบชีต " + SHEET_DATA,
          errorCode: "ERR_DATA_SHEET_NOT_FOUND"
        };
      }

      var lastRow = sheet.getLastRow();
      if (lastRow < 2) {
        var emptyData = {
          vendors: [],
          sites: [],
          billTypes: ["TAX BILL", "CASH BILL"],
          branches: ["สนญ.", "สาขา 1", "สาขา 2"]
        };
        return { success: true, data: emptyData };
      }

      // Read columns A:E only (1 to 5) to protect H:K
      var values = sheet.getRange(2, 1, lastRow - 1, 5).getValues();

      var vendorMap = {};
      var vendors = [];
      var sites = [];
      var billTypes = [];
      var branches = [];

      for (var r = 0; r < values.length; r++) {
        var row = values[r];

        // Col A (Vendor), Col B (Tax ID)
        var company = row[0] ? row[0].toString().trim() : "";
        var taxId = row[1] ? row[1].toString().trim() : "";
        if (company && !vendorMap[company.toLowerCase()]) {
          vendorMap[company.toLowerCase()] = true;
          vendors.push({
            companyName: company,
            taxId: taxId
          });
        }

        // Col C (Site)
        var site = row[2] ? row[2].toString().trim() : "";
        if (site && sites.indexOf(site) === -1) {
          sites.push(site);
        }

        // Col D (Bill Type)
        var bType = row[3] ? row[3].toString().trim() : "";
        if (bType && billTypes.indexOf(bType) === -1) {
          billTypes.push(bType);
        }

        // Col E (Branch)
        var branch = row[4] ? row[4].toString().trim() : "";
        if (branch && branches.indexOf(branch) === -1) {
          branches.push(branch);
        }
      }

      // Defaults if empty
      if (billTypes.length === 0) {
        billTypes = ["TAX BILL", "CASH BILL"];
      }
      if (branches.length === 0) {
        branches = ["สนญ.", "สาขา 1", "00000"];
      }

      var result = {
        vendors: vendors,
        sites: sites,
        billTypes: billTypes,
        branches: branches
      };

      try {
        cache.put("master_data", JSON.stringify(result), CACHE_EXPIRY_SECONDS);
      } catch (cErr) {
        // Cache overflow or disabled
      }

      return {
        success: true,
        data: result
      };
    } catch (err) {
      return {
        success: false,
        message: "โหลดข้อมูลหลักไม่สำเร็จ: " + err.message,
        errorCode: "ERR_GET_MASTER_DATA"
      };
    }
  },

  /**
   * Adds a new vendor (Company Name + Tax ID) into Col A & B
   */
  addVendor: function(payload) {
    if (!payload || !payload.companyName) {
      return { success: false, message: "กรุณาระบุชื่อบริษัท/ผู้ขาย" };
    }

    var lock = LockService.getScriptLock();
    try {
      lock.waitLock(10000);
      var ss = getSpreadsheet_();
      var sheet = ss.getSheetByName(SHEET_DATA);
      if (!sheet) return { success: false, message: "ไม่พบชีต DATA" };

      var company = payload.companyName.trim();
      var taxId = (payload.taxId || "").toString().trim();

      // Check duplicates in Col A
      var lastRow = Math.max(sheet.getLastRow(), 1);
      if (lastRow > 1) {
        var existing = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
        for (var i = 0; i < existing.length; i++) {
          if (existing[i][0] && existing[i][0].toString().trim().toLowerCase() === company.toLowerCase()) {
            return {
              success: false,
              message: "มีผู้ขายชื่อ '" + company + "' อยู่ในระบบแล้ว"
            };
          }
        }
      }

      // Find first empty cell in Column A (starting row 2)
      var targetRow = 2;
      while (sheet.getRange(targetRow, 1).getValue().toString().trim() !== "") {
        targetRow++;
      }

      sheet.getRange(targetRow, 1, 1, 2).setValues([[company, taxId]]);
      clearSystemCache_();

      AuditService.log("CREATE_VENDOR", "", "", null, { company: company, taxId: taxId });

      return {
        success: true,
        message: "บันทึกผู้ขาย '" + company + "' เรียบร้อย",
        data: { companyName: company, taxId: taxId }
      };
    } catch (err) {
      return { success: false, message: "เกิดข้อผิดพลาด: " + err.message };
    } finally {
      lock.releaseLock();
    }
  },

  /**
   * Adds a new Site into Col C
   */
  addSite: function(payload) {
    if (!payload || !payload.siteName) {
      return { success: false, message: "กรุณาระบุชื่อโครงการ / ไซต์งาน" };
    }

    var lock = LockService.getScriptLock();
    try {
      lock.waitLock(10000);
      var ss = getSpreadsheet_();
      var sheet = ss.getSheetByName(SHEET_DATA);
      if (!sheet) return { success: false, message: "ไม่พบชีต DATA" };

      var siteName = payload.siteName.trim();
      var lastRow = Math.max(sheet.getLastRow(), 1);
      if (lastRow > 1) {
        var existing = sheet.getRange(2, 3, lastRow - 1, 1).getValues();
        for (var i = 0; i < existing.length; i++) {
          if (existing[i][0] && existing[i][0].toString().trim().toLowerCase() === siteName.toLowerCase()) {
            return { success: false, message: "มีไซต์งาน '" + siteName + "' อยู่แล้ว" };
          }
        }
      }

      var targetRow = 2;
      while (sheet.getRange(targetRow, 3).getValue().toString().trim() !== "") {
        targetRow++;
      }
      sheet.getRange(targetRow, 3).setValue(siteName);
      clearSystemCache_();

      AuditService.log("CREATE_SITE", "", "", null, { siteName: siteName });

      return { success: true, message: "บันทึกไซต์งาน '" + siteName + "' สำเร็จ", data: { siteName: siteName } };
    } catch (err) {
      return { success: false, message: "เกิดข้อผิดพลาด: " + err.message };
    } finally {
      lock.releaseLock();
    }
  },

  /**
   * Adds a new Branch into Col E
   */
  addBranch: function(payload) {
    if (!payload || !payload.branchName) {
      return { success: false, message: "กรุณาระบุชื่อหรือรหัสสาขา" };
    }

    var lock = LockService.getScriptLock();
    try {
      lock.waitLock(10000);
      var ss = getSpreadsheet_();
      var sheet = ss.getSheetByName(SHEET_DATA);
      if (!sheet) return { success: false, message: "ไม่พบชีต DATA" };

      var branchName = payload.branchName.trim();
      var targetRow = 2;
      while (sheet.getRange(targetRow, 5).getValue().toString().trim() !== "") {
        targetRow++;
      }
      sheet.getRange(targetRow, 5).setValue(branchName);
      clearSystemCache_();

      AuditService.log("CREATE_BRANCH", "", "", null, { branchName: branchName });

      return { success: true, message: "บันทึกสาขา '" + branchName + "' สำเร็จ", data: { branchName: branchName } };
    } catch (err) {
      return { success: false, message: "เกิดข้อผิดพลาด: " + err.message };
    } finally {
      lock.releaseLock();
    }
  }
};
