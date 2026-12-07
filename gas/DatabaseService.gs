/**
 * @fileoverview Database Initialization, Schema Verification & Repair Service
 * Creates and maintains all 12 relational sheets on blank Google Sheets automatically.
 */

var DatabaseService = (function() {
  var SCHEMAS = {
    EXPENSES: [
      "Expense ID", "Expense Date", "Document Type", "Document No",
      "Vendor ID", "Vendor Name Snapshot", "Vendor Tax ID Snapshot",
      "Branch ID", "Branch Name Snapshot",
      "Project ID", "Project Code Snapshot", "Project Name Snapshot",
      "Description",
      "Document Net Amount", "Document VAT Amount", "Document Gross Amount", "VAT Rate",
      "Allocated Net Amount", "Allocation Difference",
      "Validation Status", "Validation Override Reason",
      "Record Status",
      "Created By User ID", "Created By Name", "Created At",
      "Updated By User ID", "Updated By Name", "Updated At",
      "Attachment URL"
    ],
    EXPENSE_LINES: [
      "Expense Line ID", "Expense ID", "Line No",
      "Category Code", "Category Name",
      "Original Entered Amount", "Price Input Mode",
      "Net Amount", "VAT Amount", "Gross Amount",
      "Description", "Travel Detail Required",
      "Created At", "Updated At"
    ],
    TRAVEL_DETAILS: [
      "Travel Detail ID", "Expense Line ID", "Expense ID",
      "Travel Type",
      "Vehicle ID", "Vehicle Registration Snapshot", "Vehicle Type Snapshot",
      "Machine ID", "Machine Name Snapshot", "Machine Type Snapshot", "Machine Brand Snapshot", "Machine Model Snapshot",
      "Origin Project ID", "Origin Location Snapshot",
      "Destination Project ID", "Destination Location Snapshot",
      "Travel Purpose", "Travel Note",
      "Created By", "Created At", "Updated By", "Updated At"
    ],
    PROJECTS: [
      "Project ID", "Project Code", "Project Name", "Customer",
      "Project Value", "Contract Value",
      "Start Date", "End Date", "Project Manager",
      "Status", "Notes",
      "Created At", "Created By", "Updated At", "Updated By"
    ],
    VENDORS: [
      "Vendor ID", "Company Name", "Tax ID", "Status", "Notes",
      "Created At", "Created By", "Updated At", "Updated By"
    ],
    BRANCHES: [
      "Branch ID", "Vendor ID", "Branch Code", "Branch Name", "Status", "Notes",
      "Created At", "Created By", "Updated At", "Updated By"
    ],
    VEHICLES: [
      "Vehicle ID", "Registration Number", "Vehicle Type", "Status",
      "Created At", "Created By", "Updated At", "Updated By"
    ],
    MACHINES: [
      "Machine ID", "Machine Name", "Machine Type", "Brand", "Model", "Status",
      "Created At", "Created By", "Updated At", "Updated By"
    ],
    USERS: [
      "User ID", "Username", "Full Name", "Email",
      "Password Hash", "Password Salt", "Role", "Status",
      "Created At", "Created By", "Updated At", "Updated By", "Last Login"
    ],
    USER_PERMISSIONS: [
      "User ID", "Permission Code", "Allowed", "Updated At", "Updated By"
    ],
    AUDIT_LOG: [
      "Timestamp", "User ID", "User Name", "Action",
      "Entity Type", "Entity ID", "Before Data", "After Data", "Reason"
    ],
    SETTINGS: [
      "Key", "Value", "Description", "Updated At", "Updated By"
    ]
  };

  /**
   * Initializes all 12 sheets on a blank or existing Google Sheet.
   * Never overwrites existing transaction records.
   */
  function initializeDatabase(optSpreadsheetId) {
    try {
      var ss = optSpreadsheetId ? SpreadsheetApp.openById(optSpreadsheetId) : getSpreadsheet_();
      var createdSheets = [];
      var existingSheets = [];
      var schemaProblems = [];

      var initialDefaultSheet = null;
      var allSheets = ss.getSheets();
      if (allSheets.length === 1 && (allSheets[0].getName() === "Sheet1" || allSheets[0].getName() === "แผ่นงาน1")) {
        initialDefaultSheet = allSheets[0];
      }

      for (var sheetName in SCHEMAS) {
        var headers = SCHEMAS[sheetName];
        var sheet = ss.getSheetByName(sheetName);

        if (!sheet) {
          sheet = ss.insertSheet(sheetName);
          sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
          sheet.getRange(1, 1, 1, headers.length)
            .setBackground("#1565C0")
            .setFontColor("#FFFFFF")
            .setFontWeight("bold");
          sheet.setFrozenRows(1);
          createdSheets.push(sheetName);
        } else {
          existingSheets.push(sheetName);
          // Check if headers match
          var curHeaders = sheet.getRange(1, 1, 1, Math.max(sheet.getLastColumn(), 1)).getValues()[0];
          if (curHeaders.length < headers.length || !curHeaders[0]) {
            sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
            sheet.getRange(1, 1, 1, headers.length)
              .setBackground("#1565C0")
              .setFontColor("#FFFFFF")
              .setFontWeight("bold");
            sheet.setFrozenRows(1);
            schemaProblems.push("อัปเดตหัวคอลัมน์ใน " + sheetName);
          }
        }
      }

      // Remove default empty "Sheet1" if our sheets are ready
      if (initialDefaultSheet && createdSheets.length > 0) {
        try {
          ss.deleteSheet(initialDefaultSheet);
        } catch (e) {
          // Ignore if can't delete
        }
      }

      // Seed Initial Default Admin User in USERS if empty
      var usersSheet = ss.getSheetByName("USERS");
      if (usersSheet && usersSheet.getLastRow() <= 1) {
        var nowStr = Utils.formatTimestamp(new Date());
        var salt = Utils.generateSalt ? Utils.generateSalt() : "SALT_" + Date.now();
        var hash = Utils.hashPassword ? Utils.hashPassword("admin123", salt) : "admin123";
        usersSheet.appendRow([
          "USR-00001",
          "admin",
          "ผู้ดูแลระบบ (System Admin)",
          "thanakorn.tnks@gmail.com",
          hash,
          salt,
          "ADMIN",
          "ACTIVE",
          nowStr,
          "SYSTEM",
          nowStr,
          "SYSTEM",
          nowStr
        ]);

        // Seed Admin permissions
        var permSheet = ss.getSheetByName("USER_PERMISSIONS");
        if (permSheet && permSheet.getLastRow() <= 1) {
          var allPerms = [
            "VIEW_DASHBOARD", "CREATE_EXPENSE", "VIEW_TRANSACTIONS", "EDIT_EXPENSE", "DELETE_EXPENSE",
            "VIEW_REPORTS", "EXPORT_DATA", "VIEW_PROJECTS", "CREATE_PROJECT", "EDIT_PROJECT",
            "VIEW_PROJECT_COST", "MANAGE_VENDORS", "MANAGE_PROJECTS", "MANAGE_VEHICLES", "MANAGE_MACHINES",
            "MANAGE_BRANCHES", "MANAGE_USERS", "VIEW_DATA_QUALITY", "VIEW_AUDIT_LOG", "VALIDATION_OVERRIDE",
            "EDIT_VAT", "MANAGE_SETTINGS"
          ];
          var permRows = allPerms.map(function(code) {
            return ["USR-00001", code, true, nowStr, "SYSTEM"];
          });
          permSheet.getRange(2, 1, permRows.length, 5).setValues(permRows);
        }
      }

      // Seed Default Branch in BRANCHES if empty
      var branchSheet = ss.getSheetByName("BRANCHES");
      if (branchSheet && branchSheet.getLastRow() <= 1) {
        var nowStr = Utils.formatTimestamp(new Date());
        branchSheet.appendRow([
          "BR-00001",
          "",
          "'00000",
          "สำนักงานใหญ่",
          "ACTIVE",
          "สำนักงานใหญ่หลักของบริษัท",
          nowStr,
          "SYSTEM",
          nowStr,
          "SYSTEM"
        ]);
      }

      // Seed Default Settings in SETTINGS if empty
      var settingsSheet = ss.getSheetByName("SETTINGS");
      if (settingsSheet && settingsSheet.getLastRow() <= 1) {
        var nowStr = Utils.formatTimestamp(new Date());
        var defaultSettings = [
          ["VAT_RATE", "0.07", "อัตราภาษีมูลค่าเพิ่ม 7%", nowStr, "SYSTEM"],
          ["VALIDATION_TOLERANCE", "0.03", "เกณฑ์ความคลาดเคลื่อนเศษสตางค์ (บาท)", nowStr, "SYSTEM"],
          ["PROJECT_COST_INCLUDE_VAT", "false", "คำนวณต้นทุนรวม VAT หรือไม่ (true/false)", nowStr, "SYSTEM"],
          ["PROJECT_WARNING_PERCENT", "70", "เปอร์เซ็นต์แจ้งเตือนเฝ้าระวังงบประมาณ", nowStr, "SYSTEM"],
          ["PROJECT_HIGH_PERCENT", "90", "เปอร์เซ็นต์เตือนงบประมาณใกล้เต็ม", nowStr, "SYSTEM"],
          ["PROJECT_OVER_PERCENT", "100", "เปอร์เซ็นต์งบประมาณเกินสัญญา", nowStr, "SYSTEM"]
        ];
        settingsSheet.getRange(2, 1, defaultSettings.length, 5).setValues(defaultSettings);
      }

      return {
        success: true,
        message: "สร้างฐานข้อมูลและตารางทั้งหมด 12 ชีตบน Google Sheet สำเร็จเรียบร้อย",
        data: {
          createdSheets: createdSheets,
          existingSheets: existingSheets,
          schemaProblems: schemaProblems,
          spreadsheetId: ss.getId(),
          spreadsheetName: ss.getName()
        }
      };
    } catch (err) {
      return {
        success: false,
        message: "ไม่สามารถสร้างฐานข้อมูลได้: " + err.message,
        errorCode: "ERR_INIT_DATABASE_FAILED"
      };
    }
  }

  /**
   * Verifies that all required sheets and columns exist.
   */
  function verifyDatabaseSchema() {
    try {
      var ss = getSpreadsheet_();
      var missingSheets = [];
      var missingColumns = {};

      for (var sheetName in SCHEMAS) {
        var headers = SCHEMAS[sheetName];
        var sheet = ss.getSheetByName(sheetName);
        if (!sheet) {
          missingSheets.push(sheetName);
        } else {
          var curHeaders = sheet.getRange(1, 1, 1, Math.max(sheet.getLastColumn(), 1)).getValues()[0];
          var missingInSheet = [];
          for (var i = 0; i < headers.length; i++) {
            if (curHeaders.indexOf(headers[i]) === -1) {
              missingInSheet.push(headers[i]);
            }
          }
          if (missingInSheet.length > 0) {
            missingColumns[sheetName] = missingInSheet;
          }
        }
      }

      var isValid = missingSheets.length === 0 && Object.keys(missingColumns).length === 0;

      return {
        success: true,
        isValid: isValid,
        data: {
          missingSheets: missingSheets,
          missingColumns: missingColumns
        }
      };
    } catch (err) {
      return { success: false, message: err.message };
    }
  }

  /**
   * Repairs database schema by appending missing columns without deleting data.
   */
  function repairDatabaseSchema() {
    try {
      var ss = getSpreadsheet_();
      var repairLogs = [];

      for (var sheetName in SCHEMAS) {
        var headers = SCHEMAS[sheetName];
        var sheet = ss.getSheetByName(sheetName);
        if (!sheet) {
          sheet = ss.insertSheet(sheetName);
          sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
          sheet.getRange(1, 1, 1, headers.length).setBackground("#1565C0").setFontColor("#FFFFFF").setFontWeight("bold");
          sheet.setFrozenRows(1);
          repairLogs.push("สร้างชีต " + sheetName + " ที่ขาดหายไป");
        } else {
          var lastCol = sheet.getLastColumn();
          var curHeaders = lastCol > 0 ? sheet.getRange(1, 1, 1, lastCol).getValues()[0] : [];
          for (var i = 0; i < headers.length; i++) {
            if (curHeaders.indexOf(headers[i]) === -1) {
              var newCol = sheet.getLastColumn() + 1;
              sheet.getRange(1, newCol).setValue(headers[i]);
              sheet.getRange(1, newCol).setBackground("#1565C0").setFontColor("#FFFFFF").setFontWeight("bold");
              repairLogs.push("เพิ่มคอลัมน์ " + headers[i] + " ใน " + sheetName);
            }
          }
        }
      }

      return {
        success: true,
        message: "ซ่อมแซมโครงสร้างฐานข้อมูลเรียบร้อย (ไม่ลบข้อมูลเดิม)",
        data: { repairLogs: repairLogs }
      };
    } catch (err) {
      return { success: false, message: err.message };
    }
  }

  return {
    initializeDatabase: initializeDatabase,
    verifyDatabaseSchema: verifyDatabaseSchema,
    repairDatabaseSchema: repairDatabaseSchema
  };
})();
