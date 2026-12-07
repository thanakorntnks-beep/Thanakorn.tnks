import React, { useState } from 'react';
import { Lock, User, Eye, EyeOff, ShieldCheck, ArrowRight } from 'lucide-react';
import { AuthSession } from '../types/auth';
import { INITIAL_USERS } from '../data/mockUsers';

interface LoginViewProps {
  onLoginSuccess: (session: AuthSession) => void;
}

export const LoginView: React.FC<LoginViewProps> = ({ onLoginSuccess }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleLogin = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError('');

    if (!username.trim() || !password) {
      setError('กรุณากรอกชื่อผู้ใช้และรหัสผ่าน');
      return;
    }

    setIsLoading(true);
    setTimeout(() => {
      const q = username.trim().toLowerCase();
      const user = INITIAL_USERS.find(
        (u) => u.username.toLowerCase() === q || u.email.toLowerCase() === q
      );

      if (!user) {
        setError('ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง');
        setIsLoading(false);
        return;
      }

      if (user.status !== 'ACTIVE') {
        setError('บัญชีผู้ใช้นี้ถูกระงับการใช้งาน กรุณาติดต่อผู้ดูแลระบบ');
        setIsLoading(false);
        return;
      }

      // Successful login
      const session: AuthSession = {
        token: 'sess_' + Math.random().toString(36).substring(2),
        user: {
          userId: user.userId,
          username: user.username,
          fullName: user.fullName,
          email: user.email,
          role: user.role,
          permissions: user.effectivePermissions
        }
      };

      setIsLoading(false);
      onLoginSuccess(session);
    }, 400);
  };

  const handleQuickLogin = (role: 'ADMIN' | 'ACCOUNTING' | 'STAFF') => {
    const user = INITIAL_USERS.find((u) => u.role === role);
    if (!user) return;
    setUsername(user.username);
    setPassword(role === 'ADMIN' ? 'Admin@1234' : role === 'ACCOUNTING' ? 'Acc@1234' : 'Staff@1234');
    const session: AuthSession = {
      token: 'sess_' + Math.random().toString(36).substring(2),
      user: {
        userId: user.userId,
        username: user.username,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        permissions: user.effectivePermissions
      }
    };
    onLoginSuccess(session);
  };

  return (
    <div className="min-h-screen bg-[#F6F8FB] flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-2xl shadow-xl border border-gray-100 overflow-hidden">
        {/* Header */}
        <div className="bg-[#0D47A1] p-8 text-white text-center relative overflow-hidden">
          <div className="w-16 h-16 bg-[#1565C0] rounded-2xl mx-auto flex items-center justify-center text-3xl font-bold shadow-inner mb-3">
            ฿
          </div>
          <h2 className="text-2xl font-bold tracking-tight">EXPENSE PRO</h2>
          <p className="text-xs text-blue-200 mt-1">ระบบบันทึกและบริหารค่าใช้จ่ายโครงการ</p>
        </div>

        {/* Form Body */}
        <div className="p-8 space-y-5">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg font-medium">
              {error}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                ชื่อผู้ใช้งานหรืออีเมล (Username / Email)
              </label>
              <div className="relative">
                <User className="w-4 h-4 absolute left-3.5 top-3.5 text-gray-400" />
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="admin หรือ email@company.co.th"
                  className="w-full h-11 pl-10 pr-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-[#1565C0] focus:ring-2 focus:ring-blue-100 transition-all"
                  autoFocus
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                รหัสผ่าน (Password)
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 absolute left-3.5 top-3.5 text-gray-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="กรอกรหัสผ่านของคุณ"
                  className="w-full h-11 pl-10 pr-10 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-[#1565C0] focus:ring-2 focus:ring-blue-100 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-3.5 text-gray-400 hover:text-gray-600"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full h-11 bg-[#1565C0] hover:bg-[#0D47A1] text-white font-semibold rounded-xl text-sm shadow-md shadow-blue-500/10 flex items-center justify-center gap-2 transition-all"
            >
              {isLoading ? 'กำลังตรวจสอบสิทธิ์...' : 'เข้าสู่ระบบ (Sign In)'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {/* Quick Demo Switcher & Credentials Box */}
          <div className="pt-4 border-t border-gray-100 text-center space-y-3">
            <span className="text-[11px] font-medium text-gray-500 block">
              กดปุ่มด้านล่างเพื่อเข้าสู่ระบบทดสอบ หรือพิมพ์ข้อมูลล็อกอิน:
            </span>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => handleQuickLogin('ADMIN')}
                className="py-2 px-2 bg-blue-50 hover:bg-blue-100 text-[#1565C0] rounded-xl text-xs font-semibold border border-blue-200 transition-colors cursor-pointer"
              >
                <div>Admin (ผู้ดูแล)</div>
                <div className="text-[10px] text-gray-500 font-normal">admin / Admin@1234</div>
              </button>
              <button
                type="button"
                onClick={() => handleQuickLogin('ACCOUNTING')}
                className="py-2 px-2 bg-purple-50 hover:bg-purple-100 text-purple-700 rounded-xl text-xs font-semibold border border-purple-200 transition-colors cursor-pointer"
              >
                <div>Accounting (บัญชี)</div>
                <div className="text-[10px] text-gray-500 font-normal">accounting / Acc@1234</div>
              </button>
              <button
                type="button"
                onClick={() => handleQuickLogin('STAFF')}
                className="py-2 px-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-xl text-xs font-semibold border border-emerald-200 transition-colors cursor-pointer"
              >
                <div>Staff (ช่าง/จัดซื้อ)</div>
                <div className="text-[10px] text-gray-500 font-normal">staff / Staff@1234</div>
              </button>
            </div>
          </div>
        </div>

        <div className="p-4 bg-gray-50 border-t border-gray-100 text-center text-xs text-gray-500 flex items-center justify-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-[#1565C0]" />
          <span>ระบบรักษาความปลอดภัยเซสชันและฐานข้อมูล Google Sheets</span>
        </div>
      </div>
    </div>
  );
};
