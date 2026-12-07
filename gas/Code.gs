/**
 * @fileoverview Main Controller and Configuration for Expense Management System
 * Google Apps Script Web App
 */

// ============================================================================
// CONFIGURATION
// ============================================================================

var SPREADSHEET_ID = "";

var SHEET_SUMMARY = "Summary";
var SHEET_DATA = "DATA";
var SHEET_AUDIT = "AUDIT_LOG";
var SHEET_USERS = "USERS";
var SHEET_PROJECTS = "PROJECTS";
var SHEET_SETTINGS = "SETTINGS";

var SUMMARY_HEADER_ROW = 5;
var SUMMARY_FIRST_DATA_ROW = 6;

var VAT_RATE = 0.07;
var VALIDATION_TOLERANCE = 0.03; // THB
var CACHE_EXPIRY_SECONDS = 600;

// System Settings
var SYSTEM_SETTINGS = {
  vatRate: 0.07,
  tolerance: 0.03,
  projectCostIncludeVat: false,
  costThresholds: {
    normal: 70,
    watch: 90,
    high: 100
  }
};

// ============================================================================
// WEB APP ENTRY POINT
// ============================================================================

function doGet(e) {
  var template = HtmlService.createTemplateFromFile("Index");
  return template
    .evaluate()
    .setTitle("ระบบบันทึกและบริหารค่าใช้จ่ายโครงการ (Expense Management)")
    .setFaviconUrl("https://www.gstatic.com/images/branding/product/1x/sheets_2020q4_48dp.png")
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag("viewport", "width=device-width, initial-scale=1.0");
}

function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

// ============================================================================
// FIRST-RUN INITIALIZATION
// ============================================================================

function initializeSystem() {
  try {
    var ss = getSpreadsheet_();
    var logs = [];

    var initialDefaultSheet = null;
    var allSheets = ss.getSheets();
    if (allSheets.length === 1 && (allSheets[0].getName() === "Sheet1" || allSheets[0].getName() === "แผ่นงาน1")) {
      initialDefaultSheet = allSheets[0];
    }

    var SUMMARY_HEADERS = [
      "No.", "Date", "TIN", "Document No.", "Branch",
      "Company", "Description", "Price (Net)", "VAT 7%", "Price + VAT",
      "Site", "On-site Materials", "Consumables", "Tools & Equipment", "Fuel & Toll",
      "Rental & Services", "Entertainment", "General Expenses", "Labor Cost", "Tax PP20/53/3",
      "Bill Type", "Total Amount", "Difference", "Discount", "Validation Status",
      "Record ID", "Created At", "Created By", "Updated At", "Updated By",
      "Attachment URL", "Record Status", "Project ID"
    ];

    // 1. Verify or Create Summary Sheet
    var summarySheet = ss.getSheetByName(SHEET_SUMMARY);
    if (!summarySheet) {
      summarySheet = ss.insertSheet(SHEET_SUMMARY);
      // Row 1: Title
      summarySheet.getRange(1, 1).setValue("ระบบบันทึกและบริหารรายจ่ายโครงการ (Project Expense Management)");
      summarySheet.getRange(1, 1).setFontSize(14).setFontWeight("bold").setFontColor("#0D47A1");
      // Row 5: 33 column headers
      summarySheet.getRange(SUMMARY_HEADER_ROW, 1, 1, SUMMARY_HEADERS.length).setValues([SUMMARY_HEADERS]);
      summarySheet.getRange(SUMMARY_HEADER_ROW, 1, 1, SUMMARY_HEADERS.length)
        .setBackground("#1565C0")
        .setFontColor("#FFFFFF")
        .setFontWeight("bold");
      summarySheet.setFrozenRows(SUMMARY_HEADER_ROW);
      logs.push("สร้างชีต " + SHEET_SUMMARY + " พร้อมทั้ง 33 คอลัมน์เรียบร้อย");
    } else {
      logs.push("พบชีต " + SHEET_SUMMARY + " เรียบร้อย");

      // Check and extend Summary headers (A:W standard, X:AF + AG Project ID)
      var maxCols = Math.max(summarySheet.getLastColumn(), 33);
      var headerRange = summarySheet.getRange(SUMMARY_HEADER_ROW, 1, 1, maxCols);
      var currentHeaders = headerRange.getValues()[0];

      var expectedExtensions = [
        { col: 24, name: "Discount" },            // Col X
        { col: 25, name: "Validation Status" },  // Col Y
        { col: 26, name: "Record ID" },          // Col Z
        { col: 27, name: "Created At" },         // Col AA
        { col: 28, name: "Created By" },         // Col AB
        { col: 29, name: "Updated At" },         // Col AC
        { col: 30, name: "Updated By" },         // Col AD
        { col: 31, name: "Attachment URL" },     // Col AE
        { col: 32, name: "Record Status" },      // Col AF
        { col: 33, name: "Project ID" }          // Col AG (Relational Key)
      ];

      var headersAdded = 0;
      for (var i = 0; i < expectedExtensions.length; i++) {
        var item = expectedExtensions[i];
        var colIdx = item.col - 1;
        var currentVal = currentHeaders[colIdx] ? currentHeaders[colIdx].toString().trim() : "";
        if (!currentVal) {
          summarySheet.getRange(SUMMARY_HEADER_ROW, item.col).setValue(item.name);
          headersAdded++;
        }
      }
      logs.push("ตรวจสอบคอลัมน์ส่วนขยาย X:AG (เพิ่มใหม่ " + headersAdded + " คอลัมน์)");
    }

    // 2. Verify DATA Sheet
    var dataSheet = ss.getSheetByName(SHEET_DATA);
    if (!dataSheet) {
      dataSheet = ss.insertSheet(SHEET_DATA);
      dataSheet.getRange(1, 1, 1, 5).setValues([["Vendor Name", "Tax ID", "Site", "Bill Type", "Branch"]]);
      dataSheet.getRange(1, 1, 1, 5).setBackground("#1565C0").setFontColor("#FFFFFF").setFontWeight("bold");
      dataSheet.setFrozenRows(1);
      // Seed default Bill Types and main branch (no dummy data)
      dataSheet.appendRow(["", "", "", "TAX BILL", "สำนักงานใหญ่"]);
      dataSheet.appendRow(["", "", "", "CASH BILL", ""]);
      logs.push("สร้างชีต " + SHEET_DATA + " เรียบร้อย (ไม่มีข้อมูลเดโม่)");
    } else {
      logs.push("พบชีต " + SHEET_DATA + " เรียบร้อย");
    }

    // 3. Verify AUDIT_LOG Sheet
    var auditSheet = ss.getSheetByName(SHEET_AUDIT);
    if (!auditSheet) {
      auditSheet = ss.insertSheet(SHEET_AUDIT);
      auditSheet.getRange(1, 1, 1, 7).setValues([
        ["Timestamp", "User", "Action", "Record ID", "Document No.", "Before Data", "After Data"]
      ]);
      auditSheet.getRange(1, 1, 1, 7).setBackground("#1565C0").setFontColor("#FFFFFF").setFontWeight("bold");
      auditSheet.setFrozenRows(1);
      logs.push("สร้างชีต " + SHEET_AUDIT + " สำเร็จ");
    } else {
      logs.push("พบชีต " + SHEET_AUDIT + " เรียบร้อย");
    }

    // 4. Verify USERS Sheet & Default Admin
    AuthService.ensureUsersSheet();
    logs.push("ตรวจสอบชีต " + SHEET_USERS + " พร้อมบัญชีผู้ดูแลระบบ (Admin) สำเร็จ");

    // 5. Verify PROJECTS Sheet
    ProjectService.ensureProjectsSheet();
    logs.push("ตรวจสอบชีต " + SHEET_PROJECTS + " สำเร็จ");

    // 6. Delete initial blank Sheet1 if replaced
    if (initialDefaultSheet) {
      try {
        ss.deleteSheet(initialDefaultSheet);
        logs.push("ลบแผ่นงานเปล่าเริ่มต้น (Sheet1) เรียบร้อย");
      } catch (e) {}
    }

    clearSystemCache_();

    return {
      success: true,
      message: "ระบบสร้างและเริ่มต้นโครงสร้างชีต/คอลัมน์บน Google Sheet อัตโนมัติเรียบร้อย",
      data: {
        logs: logs,
        spreadsheetName: ss.getName(),
        spreadsheetId: ss.getId()
      }
    };
  } catch (err) {
    return {
      success: false,
      message: "เกิดข้อผิดพลาดในการเริ่มต้นระบบ: " + err.message,
      errorCode: "ERR_INIT_FAILED"
    };
  }
}

// ============================================================================
// API DISPATCHERS & RPC WRAPPERS
// ============================================================================

// Authentication
function login(usernameOrEmail, password) {
  return AuthService.login(usernameOrEmail, password);
}
function validateSession(token) {
  return AuthService.validateSession(token);
}
function logout(token) {
  return AuthService.logout(token);
}
function getUsers(token) {
  return AuthService.getUsers(token);
}
function createUser(token, payload) {
  return AuthService.createUser(token, payload);
}
function updateUser(token, userId, payload) {
  return AuthService.updateUser(token, userId, payload);
}
function deleteUser(token, userId) {
  return AuthService.deleteUser(token, userId);
}
function resetPassword(token, userId, newPassword) {
  return AuthService.resetPassword(token, userId, newPassword);
}

// Projects
function getProjects(token) {
  return ProjectService.getProjects(token);
}
function getProjectDetail(token, projectId) {
  return ProjectService.getProjectDetail(token, projectId);
}
function createProject(token, payload) {
  return ProjectService.createProject(token, payload);
}
function updateProject(token, projectId, payload) {
  return ProjectService.updateProject(token, projectId, payload);
}
function mapLegacySiteToProject(token, siteName, projectId) {
  return ProjectService.mapLegacySiteToProject(token, siteName, projectId);
}

// Master Data & Expenses
function getMasterData() {
  return MasterDataService.getMasterData();
}
function getExpenses(filters) {
  return ExpenseService.getExpenses(filters);
}
function getExpenseById(recordId) {
  return ExpenseService.getExpenseById(recordId);
}
function createExpense(payload) {
  return ExpenseService.createExpense(payload);
}
function updateExpense(recordId, payload) {
  return ExpenseService.updateExpense(recordId, payload);
}
function deleteExpense(recordId) {
  return ExpenseService.deleteExpense(recordId);
}
function restoreExpense(recordId) {
  return ExpenseService.restoreExpense(recordId);
}
function checkDuplicateDocument(documentNo, companyName) {
  return ExpenseService.checkDuplicateDocument(documentNo, companyName);
}
function getDashboardData(filters) {
  return DashboardService.getDashboardData(filters);
}
function getReports(filters) {
  return DashboardService.getReports(filters);
}
function getDataQualityIssues() {
  return DashboardService.getDataQualityIssues();
}
function addVendor(payload) {
  return MasterDataService.addVendor(payload);
}
function addSite(payload) {
  return MasterDataService.addSite(payload);
}
function addBranch(payload) {
  return MasterDataService.addBranch(payload);
}
