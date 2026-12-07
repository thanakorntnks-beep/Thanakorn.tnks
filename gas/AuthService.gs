/**
 * @fileoverview User Authentication & Permission Authorization Service
 * Manages USERS sheet, SHA-256 password hashing with salt, session tokens,
 * and role-based permissions with per-user overrides.
 */

var SHEET_USERS = "USERS";

var PERMISSION_DEFINITIONS = [
  { code: "VIEW_DASHBOARD", label: "ดูแดชบอร์ด", category: "Dashboard" },
  { code: "CREATE_EXPENSE", label: "บันทึกค่าใช้จ่ายใหม่", category: "Expense" },
  { code: "VIEW_TRANSACTIONS", label: "ดูรายการธุรกรรม", category: "Expense" },
  { code: "EDIT_EXPENSE", label: "แก้ไขรายการค่าใช้จ่าย", category: "Expense" },
  { code: "DELETE_EXPENSE", label: "ลบรายการ (Soft Delete)", category: "Expense" },
  { code: "EDIT_VAT", label: "ปรับยอด VAT เอง", category: "Expense" },
  { code: "VALIDATION_OVERRIDE", label: "บันทึกข้อยกเว้นยอดไม่ตรง", category: "Expense" },
  { code: "VIEW_PROJECTS", label: "ดูรายการโครงการ", category: "Projects" },
  { code: "CREATE_PROJECT", label: "สร้างโครงการใหม่", category: "Projects" },
  { code: "EDIT_PROJECT", label: "แก้ไขข้อมูลโครงการ", category: "Projects" },
  { code: "VIEW_PROJECT_COST", label: "ดูต้นทุนและงบประมาณโครงการ", category: "Projects" },
  { code: "VIEW_REPORTS", label: "ดูและพิมพ์รายงาน", category: "Reports" },
  { code: "EXPORT_DATA", label: "ส่งออกข้อมูล (CSV/Excel)", category: "Reports" },
  { code: "VIEW_DATA_QUALITY", label: "ตรวจสอบคุณภาพข้อมูล", category: "Audit" },
  { code: "VIEW_AUDIT_LOG", label: "ดูประวัติการแก้ไข (Audit Log)", category: "Audit" },
  { code: "MANAGE_MASTER_DATA", label: "จัดการข้อมูลหลัก (DATA Master)", category: "Settings" },
  { code: "MANAGE_USERS", label: "จัดการผู้ใช้งานและสิทธิ์", category: "Settings" }
];

var DEFAULT_ROLE_PERMISSIONS = {
  ADMIN: [
    "VIEW_DASHBOARD", "CREATE_EXPENSE", "VIEW_TRANSACTIONS", "EDIT_EXPENSE",
    "DELETE_EXPENSE", "EDIT_VAT", "VALIDATION_OVERRIDE", "VIEW_PROJECTS",
    "CREATE_PROJECT", "EDIT_PROJECT", "VIEW_PROJECT_COST", "VIEW_REPORTS",
    "EXPORT_DATA", "VIEW_DATA_QUALITY", "VIEW_AUDIT_LOG", "MANAGE_MASTER_DATA",
    "MANAGE_USERS"
  ],
  ACCOUNTING: [
    "VIEW_DASHBOARD", "CREATE_EXPENSE", "VIEW_TRANSACTIONS", "EDIT_EXPENSE",
    "EDIT_VAT", "VALIDATION_OVERRIDE", "VIEW_PROJECTS", "VIEW_PROJECT_COST",
    "VIEW_REPORTS", "EXPORT_DATA", "VIEW_DATA_QUALITY", "VIEW_AUDIT_LOG"
  ],
  STAFF: [
    "CREATE_EXPENSE", "VIEW_TRANSACTIONS", "VIEW_PROJECTS"
  ]
};

var AuthService = {
  /**
   * Initializes USERS sheet and default admin user if not exists
   */
  ensureUsersSheet: function() {
    var ss = getSpreadsheet_();
    var sheet = ss.getSheetByName(SHEET_USERS);
    if (!sheet) {
      sheet = ss.insertSheet(SHEET_USERS);
      var headers = [
        "User ID", "Username", "Full Name", "Email", "Password Hash",
        "Password Salt", "Role", "Status", "Permissions JSON",
        "Created At", "Created By", "Updated At", "Updated By", "Last Login"
      ];
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
      sheet.getRange(1, 1, 1, headers.length).setBackground("#0D47A1").setFontColor("#FFFFFF").setFontWeight("bold");
      sheet.setFrozenRows(1);

      // Create initial Admin user
      var salt = Utilities.getUuid().substring(0, 16);
      var hash = this.hashPassword_("Admin@1234", salt);
      var nowStr = Utils.formatTimestamp(new Date());

      var initialAdmin = [
        "USR-00001", "admin", "ผู้ดูแลระบบสูงสุด", "admin@company.co.th",
        hash, salt, "ADMIN", "ACTIVE", JSON.stringify({}),
        nowStr, "SYSTEM", nowStr, "SYSTEM", ""
      ];
      sheet.appendRow(initialAdmin);

      // Create demo Accounting & Staff users
      var saltAcc = Utilities.getUuid().substring(0, 16);
      var hashAcc = this.hashPassword_("Acc@1234", saltAcc);
      sheet.appendRow([
        "USR-00002", "accounting", "เจ้าหน้าที่บัญชีและการเงิน", "accounting@company.co.th",
        hashAcc, saltAcc, "ACCOUNTING", "ACTIVE", JSON.stringify({}),
        nowStr, "SYSTEM", nowStr, "SYSTEM", ""
      ]);

      var saltStaff = Utilities.getUuid().substring(0, 16);
      var hashStaff = this.hashPassword_("Staff@1234", saltStaff);
      sheet.appendRow([
        "USR-00003", "staff", "วิศวกรสนาม / ธุรการโครงการ", "staff@company.co.th",
        hashStaff, saltStaff, "STAFF", "ACTIVE", JSON.stringify({}),
        nowStr, "SYSTEM", nowStr, "SYSTEM", ""
      ]);
    }
    return sheet;
  },

  /**
   * Hashes password using SHA-256 with salt
   */
  hashPassword_: function(password, salt) {
    var raw = password + ":" + salt;
    var digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, raw, Utilities.Charset.UTF_8);
    var hex = "";
    for (var i = 0; i < digest.length; i++) {
      var byteVal = digest[i];
      if (byteVal < 0) byteVal += 256;
      var byteHex = byteVal.toString(16);
      if (byteHex.length === 1) byteHex = "0" + byteHex;
      hex += byteHex;
    }
    return hex;
  },

  /**
   * User login with username/email & password
   */
  login: function(usernameOrEmail, password) {
    if (!usernameOrEmail || !password) {
      return { success: false, message: "กรุณาระบุชื่อผู้ใช้และรหัสผ่าน" };
    }

    try {
      var sheet = this.ensureUsersSheet();
      var lastRow = sheet.getLastRow();
      if (lastRow < 2) return { success: false, message: "ไม่พบบัญชีผู้ใช้ในระบบ" };

      var values = sheet.getRange(2, 1, lastRow - 1, 14).getValues();
      var q = usernameOrEmail.toString().trim().toLowerCase();

      for (var i = 0; i < values.length; i++) {
        var row = values[i];
        var actualRow = 2 + i;
        var uId = row[0];
        var uName = (row[1] || "").toString().trim().toLowerCase();
        var uEmail = (row[3] || "").toString().trim().toLowerCase();
        var storedHash = row[4];
        var salt = row[5];
        var role = row[6] || "STAFF";
        var status = row[7] || "ACTIVE";
        var permJson = row[8] || "{}";

        if (uName === q || uEmail === q) {
          if (status.toUpperCase() !== "ACTIVE") {
            return { success: false, message: "บัญชีผู้ใช้นี้ถูกระงับการใช้งาน กรุณาติดต่อผู้ดูแลระบบ" };
          }

          var testHash = this.hashPassword_(password, salt);
          if (testHash !== storedHash) {
            return { success: false, message: "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง" };
          }

          // Compute effective permissions (Role defaults + Per-user overrides)
          var effectivePerms = this.computeEffectivePermissions_(role, permJson);

          // Update Last Login timestamp
          var nowStr = Utils.formatTimestamp(new Date());
          sheet.getRange(actualRow, 14).setValue(nowStr);

          // Generate session token
          var sessionToken = Utilities.getUuid();
          var sessionData = {
            userId: uId,
            username: row[1],
            fullName: row[2],
            email: row[3],
            role: role,
            permissions: effectivePerms,
            loginTime: nowStr
          };

          // Store in CacheService for 6 hours
          var cache = CacheService.getUserCache() || CacheService.getScriptCache();
          cache.put("sess_" + sessionToken, JSON.stringify(sessionData), 21600);

          AuditService.log("LOGIN", uId, "", null, { username: row[1], role: role });

          return {
            success: true,
            message: "เข้าสู่ระบบสำเร็จ",
            data: {
              token: sessionToken,
              user: {
                userId: uId,
                username: row[1],
                fullName: row[2],
                email: row[3],
                role: role,
                permissions: effectivePerms
              }
            }
          };
        }
      }

      return { success: false, message: "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง" };
    } catch (err) {
      return { success: false, message: "เกิดข้อผิดพลาดในการเข้าสู่ระบบ: " + err.message };
    }
  },

  /**
   * Validates active session token from client
   */
  validateSession: function(token) {
    if (!token) return null;
    try {
      var cache = CacheService.getUserCache() || CacheService.getScriptCache();
      var cached = cache.get("sess_" + token);
      if (!cached) return null;
      return JSON.parse(cached);
    } catch (e) {
      return null;
    }
  },

  /**
   * Logs out user and invalidates session token
   */
  logout: function(token) {
    if (token) {
      var sess = this.validateSession(token);
      if (sess) {
        AuditService.log("LOGOUT", sess.userId, "", null, { username: sess.username });
      }
      var cache = CacheService.getUserCache() || CacheService.getScriptCache();
      cache.remove("sess_" + token);
    }
    return { success: true, message: "ออกจากระบบเรียบร้อย" };
  },

  /**
   * Calculates effective permissions based on Role + Per-user overrides
   */
  computeEffectivePermissions_: function(role, overridesJson) {
    var defaults = DEFAULT_ROLE_PERMISSIONS[role] || DEFAULT_ROLE_PERMISSIONS.STAFF;
    var permMap = {};
    for (var i = 0; i < defaults.length; i++) {
      permMap[defaults[i]] = true;
    }

    try {
      var overrides = typeof overridesJson === "string" ? JSON.parse(overridesJson || "{}") : (overridesJson || {});
      for (var code in overrides) {
        if (overrides[code] === true) {
          permMap[code] = true;
        } else if (overrides[code] === false) {
          delete permMap[code];
        }
      }
    } catch (e) {}

    return Object.keys(permMap);
  },

  /**
   * Server-side authorization check
   */
  requirePermission: function(token, requiredPerm) {
    var sess = this.validateSession(token);
    if (!sess) {
      throw new Error("UNAUTHORIZED: กรุณาเข้าสู่ระบบก่อนทำรายการ");
    }
    if (sess.role === "ADMIN") return sess; // Admin bypass
    if (sess.permissions.indexOf(requiredPerm) === -1) {
      throw new Error("FORBIDDEN: คุณไม่มีสิทธิ์เข้าถึงฟังก์ชันนี้ (" + requiredPerm + ")");
    }
    return sess;
  },

  /**
   * Fetches all users for User Management page
   */
  getUsers: function(token) {
    this.requirePermission(token, "MANAGE_USERS");
    var sheet = this.ensureUsersSheet();
    var lastRow = sheet.getLastRow();
    if (lastRow < 2) return { success: true, data: [] };

    var values = sheet.getRange(2, 1, lastRow - 1, 14).getValues();
    var users = [];

    for (var i = 0; i < values.length; i++) {
      var r = values[i];
      var role = r[6] || "STAFF";
      var permJson = r[8] || "{}";
      var effectivePerms = this.computeEffectivePermissions_(role, permJson);

      var parsedOverrides = {};
      try { parsedOverrides = JSON.parse(permJson); } catch (e) {}

      users.push({
        userId: r[0],
        username: r[1],
        fullName: r[2],
        email: r[3],
        role: role,
        status: r[7],
        overrides: parsedOverrides,
        effectivePermissions: effectivePerms,
        createdAt: r[9],
        lastLogin: r[13] || "-"
      });
    }

    return {
      success: true,
      data: {
        users: users,
        definitions: PERMISSION_DEFINITIONS,
        defaultRolePermissions: DEFAULT_ROLE_PERMISSIONS
      }
    };
  },

  /**
   * Creates new user
   */
  createUser: function(token, payload) {
    var currentSess = this.requirePermission(token, "MANAGE_USERS");
    var sheet = this.ensureUsersSheet();

    if (!payload.username || !payload.password || !payload.fullName) {
      return { success: false, message: "กรุณากรอกข้อมูลให้ครบถ้วน" };
    }

    var uName = payload.username.trim().toLowerCase();
    var lastRow = Math.max(sheet.getLastRow(), 1);
    if (lastRow > 1) {
      var existing = sheet.getRange(2, 2, lastRow - 1, 1).getValues();
      for (var i = 0; i < existing.length; i++) {
        if (existing[i][0] && existing[i][0].toString().trim().toLowerCase() === uName) {
          return { success: false, message: "ชื่อผู้ใช้นี้มีในระบบแล้ว" };
        }
      }
    }

    var newId = "USR-" + ("0000" + (lastRow)).slice(-5);
    var salt = Utilities.getUuid().substring(0, 16);
    var hash = this.hashPassword_(payload.password, salt);
    var nowStr = Utils.formatTimestamp(new Date());
    var role = payload.role || "STAFF";
    var overrides = payload.overrides ? JSON.stringify(payload.overrides) : "{}";

    sheet.appendRow([
      newId, payload.username.trim(), payload.fullName.trim(), payload.email || "",
      hash, salt, role, "ACTIVE", overrides,
      nowStr, currentSess.username, nowStr, currentSess.username, ""
    ]);

    AuditService.log("USER_CREATE", newId, "", null, { username: payload.username, role: role });

    return { success: true, message: "สร้างผู้ใช้งาน '" + payload.username + "' เรียบร้อย" };
  },

  /**
   * Updates user role, status, and permission overrides
   */
  updateUser: function(token, userId, payload) {
    var currentSess = this.requirePermission(token, "MANAGE_USERS");
    var sheet = this.ensureUsersSheet();
    var lastRow = sheet.getLastRow();
    if (lastRow < 2) return { success: false, message: "ไม่พบผู้ใช้" };

    var values = sheet.getRange(2, 1, lastRow - 1, 14).getValues();
    for (var i = 0; i < values.length; i++) {
      if (values[i][0] === userId) {
        var rowNum = 2 + i;
        var nowStr = Utils.formatTimestamp(new Date());

        if (payload.fullName) sheet.getRange(rowNum, 3).setValue(payload.fullName.trim());
        if (payload.email !== undefined) sheet.getRange(rowNum, 4).setValue(payload.email.trim());
        if (payload.role) sheet.getRange(rowNum, 7).setValue(payload.role);
        if (payload.status) sheet.getRange(rowNum, 8).setValue(payload.status);
        if (payload.overrides !== undefined) {
          sheet.getRange(rowNum, 9).setValue(JSON.stringify(payload.overrides));
        }

        sheet.getRange(rowNum, 12).setValue(nowStr);
        sheet.getRange(rowNum, 13).setValue(currentSess.username);

        AuditService.log("USER_UPDATE", userId, "", values[i], payload);
        return { success: true, message: "อัปเดตข้อมูลผู้ใช้สำเร็จ" };
      }
    }
    return { success: false, message: "ไม่พบรหัสผู้ใช้ " + userId };
  },

  /**
   * Resets password for user
   */
  resetPassword: function(token, userId, newPassword) {
    var currentSess = this.requirePermission(token, "MANAGE_USERS");
    if (!newPassword || newPassword.length < 6) {
      return { success: false, message: "รหัสผ่านต้องมีความยาวอย่างน้อย 6 ตัวอักษร" };
    }

    var sheet = this.ensureUsersSheet();
    var lastRow = sheet.getLastRow();
    var values = sheet.getRange(2, 1, lastRow - 1, 6).getValues();

    for (var i = 0; i < values.length; i++) {
      if (values[i][0] === userId) {
        var rowNum = 2 + i;
        var salt = Utilities.getUuid().substring(0, 16);
        var hash = this.hashPassword_(newPassword, salt);

        sheet.getRange(rowNum, 5).setValue(hash);
        sheet.getRange(rowNum, 6).setValue(salt);
        sheet.getRange(rowNum, 12).setValue(Utils.formatTimestamp(new Date()));
        sheet.getRange(rowNum, 13).setValue(currentSess.username);

        AuditService.log("PASSWORD_RESET", userId, "", null, { resetBy: currentSess.username });
        return { success: true, message: "รีเซ็ตรหัสผ่านเรียบร้อย" };
      }
    }
    return { success: false, message: "ไม่พบผู้ใช้" };
  },

  /**
   * Deletes user (permanent row deletion)
   */
  deleteUser: function(token, userId) {
    var currentSess = this.requirePermission(token, "MANAGE_USERS");
    if (currentSess.userId === userId) {
      return { success: false, message: "ไม่สามารถลบบัญชีผู้ใช้ที่กำลังเข้าสู่ระบบอยู่ได้" };
    }

    var sheet = this.ensureUsersSheet();
    var lastRow = sheet.getLastRow();
    if (lastRow < 2) return { success: false, message: "ไม่พบผู้ใช้" };

    var values = sheet.getRange(2, 1, lastRow - 1, 14).getValues();
    for (var i = 0; i < values.length; i++) {
      if (values[i][0] === userId) {
        var rowNum = 2 + i;
        var deletedUsername = values[i][1];
        sheet.deleteRow(rowNum);

        AuditService.log("USER_DELETE", userId, "", values[i], { deletedBy: currentSess.username });
        return { success: true, message: "ลบผู้ใช้งาน '" + deletedUsername + "' เรียบร้อยแล้ว" };
      }
    }
    return { success: false, message: "ไม่พบรหัสผู้ใช้ " + userId };
  }
};
