import React, { useState } from 'react';
import { CheckCircle2, Eye, EyeOff, KeyRound, Loader2, Phone, X } from 'lucide-react';
import { Student } from '../../types';
import { normalizeSaudiMobile, verifyStudentPassword } from '../../utils/studentAuth';

interface StudentLoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  students: Student[];
  onLoginSuccess: (student: Student, enteredPassword: string) => void;
}

export const StudentLoginModal: React.FC<StudentLoginModalProps> = ({
  isOpen,
  onClose,
  students,
  onLoginSuccess,
}) => {
  const [mobile, setMobile] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleClose = () => {
    setError(null);
    setPassword('');
    setShowPassword(false);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanMobile = normalizeSaudiMobile(mobile);
    const trimmedPassword = password.trim();

    if (!cleanMobile || !trimmedPassword) {
      setError('يرجى إدخال رقم الجوال وكلمة السر.');
      return;
    }

    // Match student by registered mobile number
    const matched = students.find((s) => normalizeSaudiMobile(s.mobile) === cleanMobile);

    if (!matched) {
      setError('عذراً، هذا الرقم غير مسجل. يرجى استخدام رقم الجوال المعتمد للتواصل في المدرسة.');
      return;
    }

    setIsSubmitting(true);
    try {
      const isValid = await verifyStudentPassword(matched, trimmedPassword);
      if (!isValid) {
        setError('كلمة السر غير صحيحة. للدخول لأول مرة استخدم آخر 5 أرقام من رقم جوالك.');
        return;
      }

      const entered = trimmedPassword;
      setMobile('');
      setPassword('');
      setShowPassword(false);
      onClose();
      onLoginSuccess(matched, entered);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-200">
      <div className="bg-[#ffffff] rounded-t-3xl sm:rounded-3xl max-w-md w-full p-6 sm:p-8 shadow-[0_20px_60px_rgba(0,0,0,0.12)] border border-black/[0.06] relative space-y-5">
        <button
          type="button"
          onClick={handleClose}
          className="absolute top-5 left-5 p-1.5 text-[#86868b] hover:text-[#1d1d1f] hover:bg-black/[0.04] rounded-full transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="text-center sm:text-right space-y-1">
          <span className="text-[11px] font-semibold text-[#86868b] uppercase tracking-wide">
            بوابة الطلاب
          </span>
          <h3 className="text-xl font-semibold text-[#1d1d1f] tracking-tight">
            تسجيل دخول الطالب
          </h3>
          <p className="text-[12px] text-[#86868b]">
            أدخل رقم الجوال وكلمة السر للوصول إلى لوحة التحكم وساعاتك التطوعية
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-2xl bg-red-50 text-[12px] text-red-600 leading-relaxed border border-red-100">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-[12px] font-medium text-[#1d1d1f] mb-1">
              رقم الجوال
            </label>
            <div className="relative">
              <Phone className="w-4 h-4 text-[#86868b] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="tel"
                value={mobile}
                onChange={(e) => {
                  setMobile(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="0551234567"
                autoComplete="tel"
                className="w-full pr-10 pl-4 py-3 text-[14px] bg-[#f5f5f7] border border-black/[0.08] rounded-2xl focus:outline-none focus:border-[#0071e3] focus:bg-white text-right tabular-nums font-mono transition-all"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-[12px] font-medium text-[#1d1d1f] mb-1">
              كلمة السر
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-[#86868b] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="أدخل كلمة السر"
                autoComplete="current-password"
                className="w-full pr-10 pl-10 py-3 text-[14px] bg-[#f5f5f7] border border-black/[0.08] rounded-2xl focus:outline-none focus:border-[#0071e3] focus:bg-white text-right transition-all"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'إخفاء كلمة السر' : 'إظهار كلمة السر'}
                className="absolute left-3 top-1/2 -translate-y-1/2 p-1 text-[#86868b] hover:text-[#1d1d1f] cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <p className="text-[11px] text-[#86868b] mt-1.5">
              كلمة السر الافتراضية للدخول الأول هي آخر 5 أرقام من رقم جوالك.
            </p>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-3 px-4 bg-[#0071e3] hover:bg-[#0077ed] disabled:opacity-60 text-white text-[13px] font-medium rounded-full shadow-none transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>جاري التحقق...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>تسجيل الدخول</span>
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
};
