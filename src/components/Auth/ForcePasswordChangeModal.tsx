import React, { useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import { Student } from '../../types';
import { hashPassword, validateNewPassword } from '../../utils/studentAuth';

interface ForcePasswordChangeModalProps {
  isOpen: boolean;
  student: Student | null;
  onSaveNewPassword: (passwordHash: string) => Promise<void> | void;
  onCancelLogin: () => void;
}

export const ForcePasswordChangeModal: React.FC<ForcePasswordChangeModalProps> = ({
  isOpen,
  student,
  onSaveNewPassword,
  onCancelLogin,
}) => {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  if (!isOpen || !student) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const validationError = validateNewPassword(
      newPassword,
      confirmPassword,
      student.mobile
    );
    if (validationError) {
      setError(validationError);
      return;
    }

    setIsSaving(true);
    try {
      const passwordHash = await hashPassword(newPassword.trim());
      await onSaveNewPassword(passwordHash);
      setNewPassword('');
      setConfirmPassword('');
    } catch {
      setError('حدث خطأ أثناء حفظ كلمة السر الجديدة. يرجى المحاولة مرة أخرى.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-200">
      <div className="bg-[#ffffff] rounded-t-3xl sm:rounded-3xl max-w-md w-full p-6 sm:p-8 shadow-[0_24px_64px_rgba(0,0,0,0.18)] border border-black/[0.06] space-y-5">
        <div className="space-y-2 text-center sm:text-right">
          <div className="w-12 h-12 rounded-2xl bg-[#0071e3]/10 text-[#0071e3] flex items-center justify-center mx-auto sm:mx-0">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[11px] font-semibold text-[#0071e3]">
              تأمين الحساب · الدخول الأول
            </span>
            <h2 className="text-xl font-bold text-[#1d1d1f] mt-0.5">
              تعيين كلمة سر جديدة
            </h2>
            <p className="text-[12.5px] text-[#6e6e73] mt-1 leading-relaxed">
              مرحباً <strong className="text-[#1d1d1f]">{student.name}</strong>، لحماية حسابك يرجى تعيين كلمة سر خاصة بك تختلف عن آخر 5 أرقام من رقم جوالك قبل الدخول إلى لوحة التحكم.
            </p>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-2xl bg-rose-50 text-[12.5px] text-rose-700 leading-relaxed border border-rose-200 font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-[12.5px] font-semibold text-[#1d1d1f]">
              كلمة السر الجديدة
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-[#86868b] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type={showNew ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="6 أحرف أو أرقام على الأقل"
                autoComplete="new-password"
                className="w-full h-11 pr-10 pl-10 text-[14px] bg-[#f8f9fb] border border-black/[0.08] rounded-2xl focus:outline-none focus:border-[#0071e3] focus:bg-white transition-all"
                required
              />
              <button
                type="button"
                onClick={() => setShowNew((prev) => !prev)}
                aria-label={showNew ? 'إخفاء كلمة السر' : 'إظهار كلمة السر'}
                className="absolute left-3 top-1/2 -translate-y-1/2 p-1 text-[#86868b] hover:text-[#1d1d1f] cursor-pointer"
              >
                {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-[12.5px] font-semibold text-[#1d1d1f]">
              تأكيد كلمة السر الجديدة
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-[#86868b] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type={showConfirm ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="أعد إدخال كلمة السر الجديدة"
                autoComplete="new-password"
                className="w-full h-11 pr-10 pl-10 text-[14px] bg-[#f8f9fb] border border-black/[0.08] rounded-2xl focus:outline-none focus:border-[#0071e3] focus:bg-white transition-all"
                required
              />
              <button
                type="button"
                onClick={() => setShowConfirm((prev) => !prev)}
                aria-label={showConfirm ? 'إخفاء تأكيد كلمة السر' : 'إظهار تأكيد كلمة السر'}
                className="absolute left-3 top-1/2 -translate-y-1/2 p-1 text-[#86868b] hover:text-[#1d1d1f] cursor-pointer"
              >
                {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="bg-[#f5f5f7] rounded-2xl p-3 text-[11.5px] text-[#6e6e73] space-y-1">
            <div>• يجب أن تكون 6 أحرف أو أرقام على الأقل.</div>
            <div>• يجب ألا تطابق آخر 5 أرقام من رقم جوالك.</div>
          </div>

          <button
            type="submit"
            disabled={isSaving}
            className="w-full min-h-[46px] py-3 px-4 bg-[#0071e3] hover:bg-[#0077ed] disabled:opacity-60 text-white text-[13.5px] font-semibold rounded-full transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            {isSaving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>جاري حفظ كلمة السر...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>حفظ كلمة السر والدخول للوحة التحكم</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onCancelLogin}
            disabled={isSaving}
            className="w-full py-2.5 text-[12.5px] font-medium text-[#6e6e73] hover:text-[#1d1d1f] transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>إلغاء تسجيل الدخول</span>
          </button>
        </form>
      </div>
    </div>
  );
};
