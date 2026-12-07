/**
 * @fileoverview Audit Logging Service for tracking all accounting mutations
 */

var AuditService = {
  /**
   * Logs an action to the AUDIT_LOG sheet
   * @param {string} action - CREATE | UPDATE | DELETE | RESTORE | VALIDATION_OVERRIDE
   * @param {string} recordId
   * @param {string} documentNo
   * @param {Object|string} beforeData
   * @param {Object|string} afterData
   */
  log: function(action, recordId, documentNo, beforeData, afterData) {
    try {
      var ss = getSpreadsheet_();
      var sheet = ss.getSheetByName(SHEET_AUDIT);
      if (!sheet) {
        sheet = ss.insertSheet(SHEET_AUDIT);
        sheet.getRange(1, 1, 1, 7).setValues([
          ["Timestamp", "User", "Action", "Record ID", "Document No.", "Before Data", "After Data"]
        ]);
        sheet.getRange(1, 1, 1, 7).setBackground("#1565C0").setFontColor("#FFFFFF").setFontWeight("bold");
        sheet.setFrozenRows(1);
      }

      var userEmail = "system";
      try {
        userEmail = Session.getActiveUser().getEmail() || Session.getEffectiveUser().getEmail() || "user";
      } catch (e) {}

      var nowStr = Utils.formatTimestamp(new Date());
      var beforeStr = typeof beforeData === "object" ? JSON.stringify(beforeData) : (beforeData || "");
      var afterStr = typeof afterData === "object" ? JSON.stringify(afterData) : (afterData || "");

      sheet.appendRow([
        nowStr,
        userEmail,
        action,
        recordId || "",
        documentNo || "",
        beforeStr,
        afterStr
      ]);
    } catch (err) {
      Logger.log("Audit log error: " + err.message);
    }
  }
};
