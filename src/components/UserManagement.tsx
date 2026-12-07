import React, { useState } from 'react';
import { UserPlus, Shield, KeyRound, Check, X, Edit, Trash2 } from 'lucide-react';
import { AppUser, PERMISSION_LIST, DEFAULT_ROLE_PERMS, UserRole } from '../types/auth';

interface UserManagementProps {
  users: AppUser[];
  onUpdateUser: (updatedUser: AppUser) => void;
  onCreateUser: (newUser: AppUser) => void;
  onResetPassword: (userId: string, newPw: string) => void;
  onDeleteUser: (userId: string) => void;
  showToast: (msg: string, type: 'success' | 'error' | 'warning' | 'info') => void;
}

export const UserManagement: React.FC<UserManagementProps> = ({
  users,
  onUpdateUser,
  onCreateUser,
  onResetPassword,
  onDeleteUser,
  showToast
}) => {
  const [selectedUser, setSelectedUser] = useState<AppUser | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showResetModal, setShowResetModal] = useState(false);
  const [resetTargetUser, setResetTargetUser] = useState<AppUser | null>(null);
  const [newPassword, setNewPassword] = useState('');

  // Edit user state
  const [showEditModal, setShowEditModal] = useState(false);
  const [editTargetUser, setEditTargetUser] = useState<AppUser | null>(null);
  const [editUsername, setEditUsername] = useState('');
  const [editFullName, setEditFullName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editRole, setEditRole] = useState<UserRole>('STAFF');
  const [editPassword, setEditPassword] = useState('');

  // New user form state
  const [newUsername, setNewUsername] = useState('');
  const [newFullName, setNewFullName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('STAFF');
  const [initialPassword, setInitialPassword] = useState('');

  const handleOpenEditUser = (user: AppUser) => {
    setEditTargetUser(user);
    setEditUsername(user.username);
    setEditFullName(user.fullName);
    setEditEmail(user.email);
    setEditRole(user.role);
    setEditPassword('');
    setShowEditModal(true);
  };

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTargetUser) return;
    if (!editUsername.trim() || !editFullName.trim()) {
      showToast('กรุณากรอกชื่อผู้ใช้และชื่อ-นามสกุล', 'warning');
      return;
    }

    if (editPassword && editPassword.length < 6) {
      showToast('รหัสผ่านต้องมีความยาวอย่างน้อย 6 ตัวอักษร', 'warning');
      return;
    }

    // Role defaults change handling
    let effective = editTargetUser.effectivePermissions;
    if (editRole !== editTargetUser.role) {
      const defaults = DEFAULT_ROLE_PERMS[editRole] || [];
      const effectiveSet = new Set(defaults);
      Object.entries(editTargetUser.overrides).forEach(([code, allowed]) => {
        if (allowed) effectiveSet.add(code);
        else effectiveSet.delete(code);
      });
      effective = Array.from(effectiveSet);
    }

    const updated: AppUser = {
      ...editTargetUser,
      username: editUsername.trim(),
      fullName: editFullName.trim(),
      email: editEmail.trim(),
      role: editRole,
      effectivePermissions: effective
    };

    onUpdateUser(updated);
    if (selectedUser?.userId === updated.userId) {
      setSelectedUser(updated);
    }

    if (editPassword) {
      onResetPassword(editTargetUser.userId, editPassword);
      showToast(`แก้ไขข้อมูลและเปลี่ยนรหัสผ่านของ "${updated.fullName}" สำเร็จ`, 'success');
    } else {
      showToast(`แก้ไขข้อมูลของ "${updated.fullName}" สำเร็จ`, 'success');
    }

    setShowEditModal(false);
  };

  const handleTogglePermission = (user: AppUser, permCode: string) => {
    const roleDefaults = DEFAULT_ROLE_PERMS[user.role] || [];
    const isRoleDefault = roleDefaults.includes(permCode);

    // Current state in effective
    const isCurrentlyAllowed = user.effectivePermissions.includes(permCode);
    const newOverrides = { ...user.overrides };

    if (isRoleDefault) {
      // If it was default and user turns it OFF -> override false
      if (isCurrentlyAllowed) {
        newOverrides[permCode] = false;
      } else {
        // If turned back ON -> delete override
        delete newOverrides[permCode];
      }
    } else {
      // Not default: if user turns it ON -> override true
      if (!isCurrentlyAllowed) {
        newOverrides[permCode] = true;
      } else {
        delete newOverrides[permCode];
      }
    }

    // Recompute effective permissions
    const effectiveSet = new Set(roleDefaults);
    Object.entries(newOverrides).forEach(([code, allowed]) => {
      if (allowed) effectiveSet.add(code);
      else effectiveSet.delete(code);
    });

    const updated: AppUser = {
      ...user,
      overrides: newOverrides,
      effectivePermissions: Array.from(effectiveSet)
    };

    onUpdateUser(updated);
    if (selectedUser?.userId === user.userId) {
      setSelectedUser(updated);
    }
    showToast(`อัปเดตสิทธิ์ ${permCode} ของ ${user.username} เรียบร้อย`, 'success');
  };

  const handleRoleChange = (user: AppUser, newRole: UserRole) => {
    const defaults = DEFAULT_ROLE_PERMS[newRole] || [];
    const effectiveSet = new Set(defaults);
    Object.entries(user.overrides).forEach(([code, allowed]) => {
      if (allowed) effectiveSet.add(code);
      else effectiveSet.delete(code);
    });

    const updated: AppUser = {
      ...user,
      role: newRole,
      effectivePermissions: Array.from(effectiveSet)
    };

    onUpdateUser(updated);
    if (selectedUser?.userId === user.userId) {
      setSelectedUser(updated);
    }
    showToast(`เปลี่ยนบทบาทของ ${user.username} เป็น ${newRole}`, 'success');
  };

  const handleStatusToggle = (user: AppUser) => {
    const newStatus = user.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    const updated: AppUser = { ...user, status: newStatus };
    onUpdateUser(updated);
    if (selectedUser?.userId === user.userId) setSelectedUser(updated);
    showToast(`${newStatus === 'ACTIVE' ? 'เปิดใช้งาน' : 'ระงับการใช้งาน'} บัญชี ${user.username}`, 'info');
  };

  const handleDeleteUser = (user: AppUser) => {
    if (users.length <= 1) {
      return showToast('ไม่สามารถลบผู้ใช้งานคนสุดท้ายของระบบได้', 'error');
    }
    if (confirm(`คุณต้องการลบผู้ใช้งาน "${user.fullName}" (@${user.username}) ออกจากระบบอย่างถาวรหรือไม่?`)) {
      onDeleteUser(user.userId);
      if (selectedUser?.userId === user.userId) {
        const remaining = users.filter((u) => u.userId !== user.userId);
        setSelectedUser(remaining.length > 0 ? remaining[0] : null);
      }
      showToast(`ลบผู้ใช้งาน @${user.username} เรียบร้อย`, 'success');
    }
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUsername.trim() || !newFullName.trim() || !initialPassword) {
      showToast('กรุณากรอกข้อมูลให้ครบถ้วน', 'warning');
      return;
    }

    const newUser: AppUser = {
      userId: `USR-${('0000' + (users.length + 1)).slice(-5)}`,
      username: newUsername.trim(),
      fullName: newFullName.trim(),
      email: newEmail.trim() || `${newUsername}@company.co.th`,
      role: newRole,
      status: 'ACTIVE',
      overrides: {},
      effectivePermissions: DEFAULT_ROLE_PERMS[newRole] || [],
      createdAt: new Date().toLocaleString('th-TH'),
      lastLogin: '-'
    };

    onCreateUser(newUser);
    setShowAddModal(false);
    setNewUsername('');
    setNewFullName('');
    setNewEmail('');
    setInitialPassword('');
    showToast(`สร้างผู้ใช้งาน ${newUser.username} เรียบร้อย`, 'success');
  };

  const handleResetSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTargetUser || !newPassword || newPassword.length < 6) {
      showToast('รหัสผ่านต้องมีความยาวอย่างน้อย 6 ตัวอักษร', 'warning');
      return;
    }
    onResetPassword(resetTargetUser.userId, newPassword);
    setShowResetModal(false);
    setNewPassword('');
    showToast(`รีเซ็ตรหัสผ่านของ ${resetTargetUser.username} สำเร็จ`, 'success');
  };

  return (
    <div className="space-y-6">
      {/* Header card */}
      <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-2xs flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-semibold text-[#0D47A1]">
            จัดการผู้ใช้งาน & กำหนดสิทธิ์เข้าถึง (User Management & Permissions)
          </h3>
          <p className="text-xs text-gray-500 mt-1">
            รองรับ Role Default Permissions + Per-user Permission Overrides (ผู้ใช้ในบทบาทเดียวกันสามารถกำหนดสิทธิ์แยกเฉพาะรายบุคคลได้)
          </p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="flex items-center gap-1.5 px-4 py-2 bg-[#1565C0] hover:bg-[#0D47A1] text-white text-xs font-semibold rounded-lg shadow-xs"
        >
          <UserPlus className="w-4 h-4" /> เพิ่มผู้ใช้งานใหม่
        </button>
      </div>

      {/* Main Grid: User List & Permission Matrix */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* User List */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-2xs overflow-hidden lg:col-span-1">
          <div className="p-4 border-b border-gray-200 bg-[#F8FAFC]">
            <span className="text-xs font-semibold text-gray-700">รายชื่อผู้ใช้งานในระบบ ({users.length})</span>
          </div>
          <div className="divide-y divide-gray-200 max-h-[600px] overflow-y-auto">
            {users.map((u) => {
              const isSelected = selectedUser?.userId === u.userId;
              return (
                <div
                  key={u.userId}
                  onClick={() => setSelectedUser(u)}
                  className={`p-4 cursor-pointer transition-colors ${
                    isSelected ? 'bg-blue-50/70 border-l-4 border-[#1565C0]' : 'hover:bg-gray-50'
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="font-semibold text-sm text-gray-900">{u.fullName}</div>
                      <div className="text-xs text-gray-500 font-mono mt-0.5">@{u.username} • {u.email}</div>
                    </div>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        u.status === 'ACTIVE' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                      }`}
                    >
                      {u.status}
                    </span>
                  </div>

                  <div className="flex items-center justify-between mt-3 text-xs">
                    <span className="bg-[#EAF3FF] text-[#1565C0] font-semibold px-2 py-0.5 rounded text-[11px]">
                      {u.role}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenEditUser(u);
                        }}
                        className="text-blue-600 hover:text-blue-800 flex items-center gap-1 text-[11px] font-medium"
                      >
                        <Edit className="w-3 h-3" /> แก้ไข
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setResetTargetUser(u);
                          setShowResetModal(true);
                        }}
                        className="text-gray-500 hover:text-[#1565C0] flex items-center gap-1 text-[11px]"
                      >
                        <KeyRound className="w-3 h-3" /> รีเซ็ตรหัส
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteUser(u);
                        }}
                        className="text-gray-400 hover:text-red-600 flex items-center gap-1 text-[11px] p-1 rounded hover:bg-red-50"
                        title="ลบผู้ใช้งาน"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Permission Overrides Matrix Editor */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-2xs overflow-hidden lg:col-span-2">
          {selectedUser ? (
            <div className="p-6 space-y-6">
              {/* User Summary Top */}
              <div className="flex flex-wrap items-center justify-between pb-4 border-b border-gray-200 gap-4">
                <div>
                  <h4 className="text-lg font-bold text-[#0D47A1]">{selectedUser.fullName}</h4>
                  <div className="text-xs text-gray-500 font-mono">
                    User ID: {selectedUser.userId} | Username: @{selectedUser.username}
                  </div>
                </div>

                <div className="flex items-center gap-2.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => handleOpenEditUser(selectedUser)}
                    className="px-2.5 py-1 text-xs font-semibold rounded-md bg-blue-50 text-[#1565C0] hover:bg-blue-100 flex items-center gap-1 border border-blue-200 cursor-pointer"
                  >
                    <Edit className="w-3.5 h-3.5" /> แก้ไข
                  </button>

                  <div className="flex items-center gap-1 text-xs">
                    <span className="text-gray-500">บทบาท:</span>
                    <select
                      value={selectedUser.role}
                      onChange={(e) => handleRoleChange(selectedUser, e.target.value as UserRole)}
                      className="border border-gray-200 rounded-md px-2 py-1 text-xs font-semibold bg-white text-[#1565C0]"
                    >
                      <option value="ADMIN">ADMIN</option>
                      <option value="ACCOUNTING">ACCOUNTING</option>
                      <option value="STAFF">STAFF</option>
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleStatusToggle(selectedUser)}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-md border cursor-pointer ${
                      selectedUser.status === 'ACTIVE'
                        ? 'border-amber-200 text-amber-700 hover:bg-amber-50'
                        : 'border-green-200 text-green-700 hover:bg-green-50'
                    }`}
                  >
                    {selectedUser.status === 'ACTIVE' ? 'ระงับการใช้งาน' : 'เปิดใช้งาน'}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDeleteUser(selectedUser)}
                    className="px-2.5 py-1 text-xs font-semibold rounded-md border border-red-200 text-red-600 hover:bg-red-50 flex items-center gap-1 cursor-pointer"
                    title="ลบผู้ใช้งานออกจากระบบ"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> ลบผู้ใช้
                  </button>
                </div>
              </div>

              {/* Permission Matrix */}
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-bold text-gray-700 uppercase tracking-wider">
                    สิทธิ์การใช้งานของบัญชีนี้ (Permissions Checkbox Matrix)
                  </span>
                  <span className="text-xs text-gray-500">
                    อนุญาต {selectedUser.effectivePermissions.length} จาก {PERMISSION_LIST.length} สิทธิ์
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {PERMISSION_LIST.map((perm) => {
                    const isAllowed = selectedUser.effectivePermissions.includes(perm.code);
                    const isDefault = (DEFAULT_ROLE_PERMS[selectedUser.role] || []).includes(perm.code);
                    const isOverride = selectedUser.overrides[perm.code] !== undefined;

                    return (
                      <div
                        key={perm.code}
                        onClick={() => handleTogglePermission(selectedUser, perm.code)}
                        className={`p-3 rounded-lg border cursor-pointer transition-all flex items-start gap-3 ${
                          isAllowed
                            ? 'bg-blue-50/60 border-blue-200'
                            : 'bg-gray-50/50 border-gray-200 opacity-60'
                        }`}
                      >
                        <div
                          className={`w-5 h-5 rounded mt-0.5 flex items-center justify-center shrink-0 border ${
                            isAllowed
                              ? 'bg-[#1565C0] border-[#1565C0] text-white'
                              : 'bg-white border-gray-300'
                          }`}
                        >
                          {isAllowed && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-gray-800">{perm.label}</span>
                            <span className="text-[10px] font-mono text-gray-400">{perm.category}</span>
                          </div>
                          <div className="text-[11px] font-mono text-gray-500 truncate">{perm.code}</div>
                          {isOverride && (
                            <span className="inline-block mt-1 text-[10px] bg-amber-100 text-amber-800 font-bold px-1.5 py-0.2 rounded">
                              Override {isAllowed ? '(เปิดเฉพาะคน)' : '(ปิดเฉพาะคน)'}
                            </span>
                          )}
                          {!isOverride && isDefault && (
                            <span className="inline-block mt-1 text-[10px] text-gray-400">
                              (ค่าเริ่มต้นตาม {selectedUser.role})
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div className="p-16 text-center text-gray-400 space-y-2">
              <Shield className="w-10 h-10 mx-auto text-gray-300" />
              <p className="text-sm">กรุณาเลือกผู้ใช้งานจากรายการทางด้านซ้ายเพื่อแก้ไขสิทธิ์</p>
            </div>
          )}
        </div>
      </div>

      {/* Add User Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6 space-y-4">
            <div className="flex justify-between items-center border-b border-gray-100 pb-3">
              <h3 className="text-base font-bold text-[#0D47A1]">เพิ่มผู้ใช้งานใหม่ (Add User)</h3>
              <button onClick={() => setShowAddModal(false)} className="text-gray-400 hover:text-gray-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">ชื่อผู้ใช้งาน (Username) *</label>
                <input
                  type="text"
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  placeholder="เช่น somchai_eng"
                  className="w-full h-10 px-3 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-[#1565C0]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">ชื่อ-นามสกุล (Full Name) *</label>
                <input
                  type="text"
                  value={newFullName}
                  onChange={(e) => setNewFullName(e.target.value)}
                  placeholder="เช่น สมชาย สุขเกษม"
                  className="w-full h-10 px-3 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-[#1565C0]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">อีเมล (Email)</label>
                <input
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="somchai@company.co.th"
                  className="w-full h-10 px-3 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-[#1565C0]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">บทบาท (Role) *</label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as UserRole)}
                  className="w-full h-10 px-3 border border-gray-200 rounded-lg text-sm bg-white focus:outline-none focus:border-[#1565C0]"
                >
                  <option value="STAFF">STAFF (วิศวกร/ธุรการภาคสนาม)</option>
                  <option value="ACCOUNTING">ACCOUNTING (เจ้าหน้าที่บัญชี)</option>
                  <option value="ADMIN">ADMIN (ผู้ดูแลระบบ)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">รหัสผ่านเริ่มต้น *</label>
                <input
                  type="password"
                  value={initialPassword}
                  onChange={(e) => setInitialPassword(e.target.value)}
                  placeholder="ความยาวอย่างน้อย 6 ตัวอักษร"
                  className="w-full h-10 px-3 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-[#1565C0]"
                  required
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 border border-gray-200 text-gray-600 rounded-lg text-xs font-medium hover:bg-gray-50"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#1565C0] hover:bg-[#0D47A1] text-white rounded-lg text-xs font-semibold"
                >
                  สร้างผู้ใช้
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit User Modal */}
      {showEditModal && editTargetUser && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6 space-y-4">
            <div className="flex justify-between items-center border-b border-gray-100 pb-3">
              <h3 className="text-base font-bold text-[#0D47A1]">
                แก้ไขข้อมูลผู้ใช้งาน: @{editTargetUser.username}
              </h3>
              <button onClick={() => setShowEditModal(false)} className="text-gray-400 hover:text-gray-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  ชื่อ-นามสกุล (Full Name) <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={editFullName}
                  onChange={(e) => setEditFullName(e.target.value)}
                  placeholder="เช่น สมชาย สุขเกษม"
                  className="w-full h-10 px-3 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-[#1565C0]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  ชื่อผู้ใช้งาน (Username) <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={editUsername}
                  onChange={(e) => setEditUsername(e.target.value)}
                  placeholder="เช่น somchai_eng"
                  className="w-full h-10 px-3 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-[#1565C0]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">อีเมล (Email)</label>
                <input
                  type="email"
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  placeholder="somchai@company.co.th"
                  className="w-full h-10 px-3 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-[#1565C0]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">บทบาท (Role) *</label>
                <select
                  value={editRole}
                  onChange={(e) => setEditRole(e.target.value as UserRole)}
                  className="w-full h-10 px-3 border border-gray-200 rounded-lg text-sm bg-white focus:outline-none focus:border-[#1565C0]"
                >
                  <option value="STAFF">STAFF (วิศวกร/ธุรการภาคสนาม)</option>
                  <option value="ACCOUNTING">ACCOUNTING (เจ้าหน้าที่บัญชี)</option>
                  <option value="ADMIN">ADMIN (ผู้ดูแลระบบ)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  เปลี่ยนรหัสผ่านใหม่ (หากไม่ต้องการเปลี่ยน ให้เว้นว่างไว้)
                </label>
                <input
                  type="password"
                  value={editPassword}
                  onChange={(e) => setEditPassword(e.target.value)}
                  placeholder="ระบุรหัสผ่านใหม่ (อย่างน้อย 6 ตัวอักษร)"
                  className="w-full h-10 px-3 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-[#1565C0]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="px-4 py-2 border border-gray-200 text-gray-600 rounded-lg text-xs font-medium hover:bg-gray-50"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#1565C0] hover:bg-[#0D47A1] text-white rounded-lg text-xs font-semibold"
                >
                  บันทึกการแก้ไข
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reset Password Modal */}
      {showResetModal && resetTargetUser && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-sm w-full p-6 space-y-4">
            <h3 className="text-base font-bold text-[#0D47A1]">รีเซ็ตรหัสผ่าน: @{resetTargetUser.username}</h3>
            <form onSubmit={handleResetSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">รหัสผ่านใหม่ (New Password)</label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="ความยาวอย่างน้อย 6 ตัวอักษร"
                  className="w-full h-10 px-3 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-[#1565C0]"
                  required
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowResetModal(false)}
                  className="px-4 py-2 border border-gray-200 text-gray-600 rounded-lg text-xs font-medium hover:bg-gray-50"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-semibold"
                >
                  บันทึกรหัสใหม่
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
