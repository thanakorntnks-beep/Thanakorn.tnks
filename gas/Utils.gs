/**
 * @fileoverview Utility functions and math helpers for Expense Management
 */

var Utils = {
  /**
   * Returns active spreadsheet or opened by SPREADSHEET_ID
   */
  getSpreadsheet: function() {
    return getSpreadsheet_();
  },

  /**
   * Safe numeric parser. Strips commas, handles blanks, returns float or 0.
   */
  parseNumber: function(val) {
    if (val === null || val === undefined || val === "") return 0;
    if (typeof val === "number") return isNaN(val) ? 0 : val;
    var cleaned = val.toString().replace(/,/g, "").trim();
    var num = parseFloat(cleaned);
    return isNaN(num) ? 0 : num;
  },

  /**
   * Rounds number to 2 decimal places to prevent float precision drift
   */
  round2: function(num) {
    return Math.round((num + Number.EPSILON) * 100) / 100;
  },

  /**
   * Formats number as Thai Baht currency: ฿#,##0.00
   */
  formatCurrency: function(num) {
    var val = this.parseNumber(num);
    return "฿" + val.toLocaleString("th-TH", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  },

  /**
   * Safe date converter that prevents timezone shifts between Apps Script & JS client
   */
  parseDateSafe: function(val) {
    if (!val) return "";
    var d = null;
    if (val instanceof Date) {
      d = val;
    } else if (typeof val === "string") {
      var s = val.trim();
      if (!s) return "";
      // Match DD/MM/YYYY or DD-MM-YYYY
      var thMatch = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
      if (thMatch) {
        var day = parseInt(thMatch[1], 10);
        var month = parseInt(thMatch[2], 10) - 1;
        var year = parseInt(thMatch[3], 10);
        if (year > 2400) year -= 543; // Buddhist era conversion if needed
        d = new Date(year, month, day, 12, 0, 0);
      } else {
        d = new Date(s);
      }
    } else if (typeof val === "number") {
      // Excel/Sheets serial number
      d = new Date((val - (25567 + 2)) * 86400 * 1000);
    }

    if (!d || isNaN(d.getTime())) return "";

    var y = d.getFullYear();
    var m = ("0" + (d.getMonth() + 1)).slice(-2);
    var dayStr = ("0" + d.getDate()).slice(-2);
    return y + "-" + m + "-" + dayStr;
  },

  /**
   * Formats ISO date YYYY-MM-DD into DD/MM/YYYY
   */
  formatDateThai: function(isoDateStr) {
    if (!isoDateStr) return "-";
    var parts = isoDateStr.split("-");
    if (parts.length === 3) {
      return parts[2] + "/" + parts[1] + "/" + parts[0];
    }
    return isoDateStr;
  },

  /**
   * Formats timestamp into DD/MM/YYYY HH:mm:ss
   */
  formatTimestamp: function(dateObj) {
    var d = dateObj instanceof Date ? dateObj : new Date();
    var day = ("0" + d.getDate()).slice(-2);
    var mon = ("0" + (d.getMonth() + 1)).slice(-2);
    var yr = d.getFullYear();
    var hr = ("0" + d.getHours()).slice(-2);
    var min = ("0" + d.getMinutes()).slice(-2);
    var sec = ("0" + d.getSeconds()).slice(-2);
    return day + "/" + mon + "/" + yr + " " + hr + ":" + min + ":" + sec;
  },

  /**
   * Generates a collision-resistant Record ID: EXP-YYYYMMDD-XXXXXX
   */
  generateRecordId: function() {
    var now = new Date();
    var y = now.getFullYear();
    var m = ("0" + (now.getMonth() + 1)).slice(-2);
    var d = ("0" + now.getDate()).slice(-2);
    var rand = Math.floor(100000 + Math.random() * 900000);
    return "EXP-" + y + m + d + "-" + rand;
  },

  /**
   * Sanitizes string against HTML injection
   */
  sanitizeString: function(str) {
    if (str === null || str === undefined) return "";
    return str.toString()
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  },

  /**
   * Performs financial verification based on bill type and 0.03 tolerance
   */
  verifyFinancials: function(billType, price, vat, pricePlusVat, allocationSum, discount) {
    billType = (billType || "").toString().trim().toUpperCase();
    var isTaxBill = billType === "TAX BILL";

    var p = this.parseNumber(price);
    var v = this.parseNumber(vat);
    var gross = this.parseNumber(pricePlusVat);
    var alloc = this.parseNumber(allocationSum);
    var disc = this.parseNumber(discount);

    // Expense Base = categories sum minus discount
    var expenseBase = this.round2(alloc - disc);
    var calculatedVat = isTaxBill ? this.round2(expenseBase * VAT_RATE) : 0;
    var calculatedTotal = this.round2(expenseBase + calculatedVat);
    var diff = this.round2(gross - calculatedTotal);

    var status = "PASS";
    var message = "ตรวจสอบผ่านเกณฑ์";

    if (isTaxBill) {
      if (Math.abs(diff) <= VALIDATION_TOLERANCE) {
        status = "PASS";
        message = "ยอดคำนวณถูกต้องตามเกณฑ์ภาษี 7%";
      } else {
        status = "NO PASS";
        message = "ผลต่างยอดรวมเกินเกณฑ์ (" + diff.toFixed(2) + " บาท)";
      }
    } else {
      status = "EXEMPT";
      message = "ไม่ตรวจสอบ VAT สำหรับ CASH BILL";
    }

    return {
      status: status,
      isTaxBill: isTaxBill,
      expenseBase: expenseBase,
      calculatedVat: calculatedVat,
      calculatedTotal: calculatedTotal,
      enteredTotal: gross,
      difference: diff,
      message: message
    };
  }
};

/**
 * Returns spreadsheet reference
 */
function getSpreadsheet_() {
  if (typeof SPREADSHEET_ID === "string" && SPREADSHEET_ID.trim().length > 0) {
    return SpreadsheetApp.openById(SPREADSHEET_ID.trim());
  }
  return SpreadsheetApp.getActiveSpreadsheet();
}

/**
 * Invalidate all system caches in CacheService
 */
function clearSystemCache_() {
  try {
    var cache = CacheService.getScriptCache();
    cache.remove("master_data");
    cache.remove("dashboard_stats");
  } catch (e) {
    // Ignore cache error
  }
}
