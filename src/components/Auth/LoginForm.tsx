import React, { useState } from 'react';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { Student } from '../../types';
import { SUPERVISOR_PIN } from './SupervisorLoginModal';
import { normalizeSaudiMobile, verifyStudentPassword } from '../../utils/studentAuth';

interface LoginFormProps {
  students: Student[];
  onStudentLogin: (student: Student, enteredPassword?: string) => void;
  onTeacherLogin: () => void;
}

export const LoginForm: React.FC<LoginFormProps> = ({
  students,
  onStudentLogin,
  onTeacherLogin,
}) => {
  const [role, setRole] = useState<'student' | 'teacher'>('student');
  const [mobile, setMobile] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [teacherPin, setTeacherPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleStudentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanMobile = normalizeSaudiMobile(mobile);
    const trimmedPassword = password.trim();

    if (!cleanMobile || !trimmedPassword) {
      setError('يرجى إدخال رقم الجوال وكلمة السر.');
      return;
    }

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
      onStudentLogin(matched, trimmedPassword);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleTeacherSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (teacherPin.trim() === SUPERVISOR_PIN) {
      onTeacherLogin();
    } else {
      setError('الرقم السري للمشرف غير صحيح.');
    }
  };

  return (
    <div className="min-h-screen bg-[#f5f5f7] flex flex-col justify-center py-12 px-4 sm:px-6">
      <div className="max-w-md w-full mx-auto space-y-6">
        {/* Header */}
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-[#1d1d1f] text-white flex items-center justify-center mx-auto text-base font-semibold shadow-xs">
            مـ
          </div>
          <h1 className="text-2xl font-semibold text-[#1d1d1f] tracking-tight">
            منصة مُبادر للتطوع المدرسي
          </h1>
          <p className="text-[13px] text-[#86868b]">
            الهيئة الملكية بينبع · الأنشطة الطلابية 2026-2027
          </p>
        </div>

        {/* Card */}
        <div className="bg-[#ffffff] rounded-3xl p-7 border border-black/[0.04] shadow-[0_4px_24px_rgba(0,0,0,0.04)]">
          {/* Segmented control */}
          <div className="flex p-1 bg-[#f5f5f7] rounded-full mb-6 text-[12px]">
            <button
              type="button"
              onClick={() => {
                setRole('student');
                setError(null);
              }}
              className={`flex-1 py-1.5 rounded-full font-medium transition-all cursor-pointer ${
                role === 'student'
                  ? 'bg-white text-[#1d1d1f] shadow-xs'
                  : 'text-[#86868b] hover:text-[#1d1d1f]'
              }`}
            >
              دخول الطالب
            </button>
            <button
              type="button"
              onClick={() => {
                setRole('teacher');
                setError(null);
              }}
              className={`flex-1 py-1.5 rounded-full font-medium transition-all cursor-pointer ${
                role === 'teacher'
                  ? 'bg-white text-[#1d1d1f] shadow-xs'
                  : 'text-[#86868b] hover:text-[#1d1d1f]'
              }`}
            >
              لوحة المشرف
            </button>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-2xl bg-red-50 text-[12px] text-red-600 leading-relaxed border border-red-100">
              {error}
            </div>
          )}

          {role === 'student' ? (
            <form onSubmit={handleStudentSubmit} className="space-y-4">
              <div>
                <label className="block text-[12px] font-medium text-[#1d1d1f] mb-1">
                  رقم الجوال
                </label>
                <input
                  type="tel"
                  value={mobile}
                  onChange={(e) => {
                    setMobile(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="مثال: 0551234567"
                  autoComplete="tel"
                  className="w-full px-4 py-2.5 text-[13px] bg-[#f5f5f7] border border-black/[0.08] rounded-2xl focus:outline-none focus:border-[#0071e3] focus:bg-white text-right tabular-nums transition-all"
                  required
                />
              </div>

              <div>
                <label className="block text-[12px] font-medium text-[#1d1d1f] mb-1">
                  كلمة السر
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="أدخل كلمة السر"
                    autoComplete="current-password"
                    className="w-full pr-4 pl-10 py-2.5 text-[13px] bg-[#f5f5f7] border border-black/[0.08] rounded-2xl focus:outline-none focus:border-[#0071e3] focus:bg-white text-right transition-all"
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
                <p className="text-[11px] text-[#86868b] mt-1">
                  كلمة السر الافتراضية للدخول الأول هي آخر 5 أرقام من رقم جوالك.
                </p>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-2.5 px-4 bg-[#0071e3] hover:bg-[#0077ed] disabled:opacity-60 text-white text-[13px] font-medium rounded-full shadow-none transition-colors cursor-pointer flex items-center justify-center gap-2"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>جاري التحقق...</span>
                  </>
                ) : (
                  <span>دخول</span>
                )}
              </button>
            </form>
          ) : (
            <form onSubmit={handleTeacherSubmit} className="space-y-4">
              <div>
                <label className="block text-[12px] font-medium text-[#1d1d1f] mb-1">
                  الرقم السري للمشرف
                </label>
                <input
                  type="password"
                  value={teacherPin}
                  onChange={(e) => setTeacherPin(e.target.value)}
                  placeholder="أدخل الرقم السري"
                  className="w-full px-4 py-3 text-[14px] bg-[#f5f5f7] border border-black/[0.08] rounded-2xl focus:outline-none focus:border-[#0071e3] focus:bg-white text-center tabular-nums font-mono tracking-widest transition-all"
                  required
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 px-4 bg-[#1d1d1f] hover:bg-black text-white text-[13px] font-medium rounded-full shadow-none transition-colors cursor-pointer"
              >
                دخول لوحة المشرف
              </button>
            </form>
          )}
        </div>

        <div className="text-center text-[12px] text-[#86868b]">
          <span>إدارة التعليم العام بينبع 2026-2027</span>
        </div>
      </div>
    </div>
  );
};
